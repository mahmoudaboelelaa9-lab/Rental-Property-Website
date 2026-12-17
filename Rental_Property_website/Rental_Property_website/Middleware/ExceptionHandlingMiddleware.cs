using System.Text.Json;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Exceptions;

namespace Rental_Property_website.Middleware;

public sealed class ExceptionHandlingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionHandlingMiddleware> _logger;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (ApiException ex)
        {
            await WriteErrorAsync(context, ex.StatusCode, ex.Payload ?? new
            {
                message = ex.Message,
                code = ex.ErrorCode
            });
        }
        catch (KeyNotFoundException ex)
        {
            await WriteErrorAsync(context, StatusCodes.Status404NotFound, new { message = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            await WriteErrorAsync(context, StatusCodes.Status403Forbidden, new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            await WriteErrorAsync(context, StatusCodes.Status400BadRequest, new { message = ex.Message });
        }
        catch (SqlException ex) when (ex.Number is >= 50051 and <= 50066)
        {
            await WriteSqlBusinessErrorAsync(context, ex);
        }
        catch (DbUpdateException ex)
        {
            if (ex.InnerException is SqlException sqlEx && sqlEx.Number is >= 50051 and <= 50066)
            {
                await WriteSqlBusinessErrorAsync(context, sqlEx);
                return;
            }

            _logger.LogWarning(ex, "Database update conflict.");
            await WriteErrorAsync(context, StatusCodes.Status409Conflict, new
            {
                message = "The operation conflicted with an existing record or database constraint."
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled server exception.");
            await WriteErrorAsync(context, StatusCodes.Status500InternalServerError, new
            {
                message = "An unexpected internal server error occurred."
            });
        }
    }

    private static Task WriteSqlBusinessErrorAsync(HttpContext context, SqlException ex)
    {
        var statusCode = ex.Number switch
        {
            50053 => StatusCodes.Status404NotFound,
            50054 => StatusCodes.Status403Forbidden,
            50055 or 50056 or 50057 => StatusCodes.Status409Conflict,
            _ => StatusCodes.Status400BadRequest
        };

        return WriteErrorAsync(context, statusCode, new
        {
            title = statusCode == StatusCodes.Status409Conflict ? "Conflict" : "Request Error",
            status = statusCode,
            message = ex.Message,
            code = $"SQL_{ex.Number}"
        });
    }

    private static async Task WriteErrorAsync(HttpContext context, int statusCode, object body)
    {
        if (context.Response.HasStarted)
            return;

        context.Response.Clear();
        context.Response.StatusCode = statusCode;
        context.Response.ContentType = "application/json";
        await context.Response.WriteAsync(JsonSerializer.Serialize(body, JsonOptions));
    }
}
