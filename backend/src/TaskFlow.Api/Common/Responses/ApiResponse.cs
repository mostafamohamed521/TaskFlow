namespace TaskFlow.Api.Common.Responses;

/// <summary>
/// Stable response envelope used by every endpoint:
/// <c>{ success, message, code, data, errors, traceId }</c>.
/// </summary>
public sealed class ApiResponse<T>
{
    public bool Success { get; init; }
    public string? Message { get; init; }

    /// <summary>Machine readable error code (null on success), e.g. <c>not_found</c>, <c>csrf_invalid</c>.</summary>
    public string? Code { get; init; }

    public T? Data { get; init; }

    /// <summary>Field keyed validation errors (camelCase keys) or null.</summary>
    public IDictionary<string, string[]>? Errors { get; init; }

    /// <summary>Correlation id that also appears in server logs.</summary>
    public string? TraceId { get; init; }

    public static ApiResponse<T> Ok(T data, string? message = null) =>
        new() { Success = true, Message = message, Data = data };
}

public static class ApiResponse
{
    public static ApiResponse<T> Ok<T>(T data, string? message = null) => ApiResponse<T>.Ok(data, message);

    public static ApiResponse<object> Fail(
        string message,
        string code,
        IDictionary<string, string[]>? errors = null,
        string? traceId = null) =>
        new()
        {
            Success = false,
            Message = message,
            Code = code,
            Data = null,
            Errors = errors,
            TraceId = traceId
        };
}

/// <summary>Body for simple "action completed" responses that still return JSON.</summary>
public sealed record MessageResult(string Message);
