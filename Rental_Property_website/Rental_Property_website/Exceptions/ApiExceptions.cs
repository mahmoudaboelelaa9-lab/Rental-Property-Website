namespace Rental_Property_website.Exceptions;

public abstract class ApiException : Exception
{
    public int StatusCode { get; }
    public string? ErrorCode { get; }
    public object? Payload { get; }

    protected ApiException(int statusCode, string message, string? errorCode = null, object? payload = null)
        : base(message)
    {
        StatusCode = statusCode;
        ErrorCode = errorCode;
        Payload = payload;
    }
}

public sealed class BadRequestException : ApiException
{
    public BadRequestException(string message, string? errorCode = null)
        : base(StatusCodes.Status400BadRequest, message, errorCode) { }
}

public sealed class UnauthorizedException : ApiException
{
    public UnauthorizedException(string message, string? errorCode = null)
        : base(StatusCodes.Status401Unauthorized, message, errorCode) { }
}

public sealed class ForbiddenException : ApiException
{
    public ForbiddenException(string message, string? errorCode = null, object? payload = null)
        : base(StatusCodes.Status403Forbidden, message, errorCode, payload) { }
}

public sealed class NotFoundException : ApiException
{
    public NotFoundException(string message, string? errorCode = null)
        : base(StatusCodes.Status404NotFound, message, errorCode) { }
}

public sealed class ConflictException : ApiException
{
    public ConflictException(string message, string? errorCode = null)
        : base(StatusCodes.Status409Conflict, message, errorCode) { }
}

public sealed class TooManyRequestsException : ApiException
{
    public TooManyRequestsException(string message)
        : base(StatusCodes.Status429TooManyRequests, message, "RATE_LIMIT_EXCEEDED") { }
}

public sealed class ServiceUnavailableException : ApiException
{
    public ServiceUnavailableException(string message, string? errorCode = "SERVICE_UNAVAILABLE")
        : base(StatusCodes.Status503ServiceUnavailable, message, errorCode) { }
}
