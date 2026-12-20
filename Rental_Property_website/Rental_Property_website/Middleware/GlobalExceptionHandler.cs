using System.Text.Json;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Exceptions;

namespace Rental_Property_website.Middleware;

public sealed class GlobalExceptionHandler : IExceptionHandler
{
    private readonly ILogger<GlobalExceptionHandler> _logger;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger)
    {
        _logger = logger;
    }

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        if (httpContext.Response.HasStarted)
        {
            _logger.LogWarning(
                exception,
                "Response already started before handling exception for {Method} {Path} (TraceId: {TraceId})",
                httpContext.Request.Method,
                httpContext.Request.Path,
                httpContext.TraceIdentifier);
            return false;
        }

        if (exception is OperationCanceledException && httpContext.RequestAborted.IsCancellationRequested)
        {
            _logger.LogDebug(
                "Request cancelled by client for {Method} {Path} (TraceId: {TraceId})",
                httpContext.Request.Method,
                httpContext.Request.Path,
                httpContext.TraceIdentifier);
            httpContext.Response.StatusCode = 499;
            return true;
        }

        var (statusCode, title, detail, errorCode, payload) = MapException(httpContext, exception);

        var problem = new ProblemDetails
        {
            Type = $"https://httpstatuses.com/{statusCode}",
            Title = title,
            Status = statusCode,
            Detail = detail,
            Instance = httpContext.Request.Path
        };

        problem.Extensions["traceId"] = httpContext.TraceIdentifier;
        problem.Extensions["message"] = detail;
        if (!string.IsNullOrWhiteSpace(errorCode))
            problem.Extensions["code"] = errorCode;

        if (payload != null)
        {
            var element = JsonSerializer.SerializeToElement(payload, JsonOptions);
            if (element.ValueKind == JsonValueKind.Object)
            {
                foreach (var prop in element.EnumerateObject())
                {
                    problem.Extensions[prop.Name] = prop.Value.Clone();
                }
            }
        }

        httpContext.Response.Clear();
        httpContext.Response.StatusCode = statusCode;
        httpContext.Response.ContentType = "application/problem+json";
        await httpContext.Response.WriteAsync(
            JsonSerializer.Serialize(problem, JsonOptions),
            cancellationToken);

        return true;
    }

    private (int StatusCode, string Title, string Detail, string? ErrorCode, object? Payload) MapException(
        HttpContext httpContext,
        Exception exception)
    {
        switch (exception)
        {
            case ApiException apiEx:
                _logger.LogInformation(
                    "Domain API exception {StatusCode} ({ErrorCode}) on {Method} {Path} (TraceId: {TraceId}): {Message}",
                    apiEx.StatusCode,
                    apiEx.ErrorCode ?? "NONE",
                    httpContext.Request.Method,
                    httpContext.Request.Path,
                    httpContext.TraceIdentifier,
                    apiEx.Message);
                return (
                    apiEx.StatusCode,
                    ResolveTitle(apiEx.StatusCode),
                    apiEx.Message,
                    apiEx.ErrorCode,
                    apiEx.Payload);

            case KeyNotFoundException notFoundEx:
                _logger.LogInformation(
                    "Resource not found on {Method} {Path} (TraceId: {TraceId})",
                    httpContext.Request.Method,
                    httpContext.Request.Path,
                    httpContext.TraceIdentifier);
                return (
                    StatusCodes.Status404NotFound,
                    "Not Found",
                    string.IsNullOrWhiteSpace(notFoundEx.Message) ? "The requested resource was not found." : notFoundEx.Message,
                    "NOT_FOUND",
                    null);

            case UnauthorizedAccessException unauthEx:
                _logger.LogWarning(
                    "Forbidden access attempt on {Method} {Path} (TraceId: {TraceId})",
                    httpContext.Request.Method,
                    httpContext.Request.Path,
                    httpContext.TraceIdentifier);
                return (
                    StatusCodes.Status403Forbidden,
                    "Forbidden",
                    string.IsNullOrWhiteSpace(unauthEx.Message) ? "You do not have permission to perform this action." : unauthEx.Message,
                    "FORBIDDEN",
                    null);

            case SqlException sqlEx when sqlEx.Number is >= 50000 and <= 51999:
                return MapSqlBusinessError(httpContext, sqlEx);

            case DbUpdateConcurrencyException concurrencyEx:
                _logger.LogWarning(
                    concurrencyEx,
                    "Concurrency conflict on {Method} {Path} (TraceId: {TraceId})",
                    httpContext.Request.Method,
                    httpContext.Request.Path,
                    httpContext.TraceIdentifier);
                return (
                    StatusCodes.Status409Conflict,
                    "Concurrency Conflict",
                    "The record was modified by another request. Please refresh and try again.",
                    "CONCURRENCY_CONFLICT",
                    null);

            case DbUpdateException dbEx when dbEx.InnerException is SqlException innerSql && innerSql.Number is >= 50000 and <= 51999:
                return MapSqlBusinessError(httpContext, innerSql);

            case DbUpdateException dbEx:
                _logger.LogWarning(
                    dbEx,
                    "Database update constraint conflict on {Method} {Path} (TraceId: {TraceId})",
                    httpContext.Request.Method,
                    httpContext.Request.Path,
                    httpContext.TraceIdentifier);
                return (
                    StatusCodes.Status409Conflict,
                    "Conflict",
                    "The operation conflicted with an existing record or database constraint.",
                    "DB_CONFLICT",
                    null);

            default:
                _logger.LogError(
                    exception,
                    "Unhandled exception on {Method} {Path} (TraceId: {TraceId})",
                    httpContext.Request.Method,
                    httpContext.Request.Path,
                    httpContext.TraceIdentifier);
                return (
                    StatusCodes.Status500InternalServerError,
                    "Internal Server Error",
                    "An unexpected internal server error occurred.",
                    "INTERNAL_SERVER_ERROR",
                    null);
        }
    }

    private (int StatusCode, string Title, string Detail, string? ErrorCode, object? Payload) MapSqlBusinessError(
        HttpContext httpContext,
        SqlException ex)
    {
        var statusCode = ex.Number switch
        {
            50400 => StatusCodes.Status400BadRequest,
            50403 or 50054 => StatusCodes.Status403Forbidden,
            50404 or 50053 => StatusCodes.Status404NotFound,
            50409 or 50055 or 50056 or 50057 or 50062 or 50063 or 50064 => StatusCodes.Status409Conflict,
            _ => StatusCodes.Status400BadRequest
        };

        _logger.LogWarning(
            "SQL business rule error {SqlNumber} mapped to {StatusCode} on {Method} {Path} (TraceId: {TraceId})",
            ex.Number,
            statusCode,
            httpContext.Request.Method,
            httpContext.Request.Path,
            httpContext.TraceIdentifier);

        var cleanDetail = ex.Message
            .Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries)
            .FirstOrDefault()?.Trim();
        if (string.IsNullOrWhiteSpace(cleanDetail))
            cleanDetail = "A database business rule rejected the request.";

        return (
            statusCode,
            ResolveTitle(statusCode),
            cleanDetail,
            $"SQL_{ex.Number}",
            null);
    }

    private static string ResolveTitle(int statusCode) => statusCode switch
    {
        400 => "Bad Request",
        401 => "Unauthorized",
        403 => "Forbidden",
        404 => "Not Found",
        409 => "Conflict",
        429 => "Too Many Requests",
        503 => "Service Unavailable",
        _ => "Request Error"
    };
}
