using System.Diagnostics;
using System.Text.Json;
using Microsoft.AspNetCore.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Common.Middleware;

/// <summary>
/// Reads/creates an <c>X-Correlation-Id</c>, echoes it on the response and opens a logging scope
/// so every log line of the request carries it.
/// </summary>
public sealed class CorrelationIdMiddleware(RequestDelegate next, ILogger<CorrelationIdMiddleware> logger)
{
    public const string HeaderName = "X-Correlation-Id";

    public async Task InvokeAsync(HttpContext context)
    {
        var incoming = context.Request.Headers[HeaderName].ToString();
        var correlationId = IsSafe(incoming) ? incoming : Guid.NewGuid().ToString("N");
        context.TraceIdentifier = correlationId;
        context.Response.OnStarting(() =>
        {
            context.Response.Headers[HeaderName] = correlationId;
            return Task.CompletedTask;
        });

        using (logger.BeginScope(new Dictionary<string, object> { ["CorrelationId"] = correlationId }))
        {
            await next(context);
        }
    }

    private static bool IsSafe(string value) =>
        value.Length is > 0 and <= 64 && value.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_');
}

/// <summary>
/// Structured request log. Logs the matched route <b>template</b> rather than the raw path so that
/// tokens in URLs (e.g. /invitations/{token}/accept) are never written to logs. Query strings are not logged.
/// </summary>
public sealed class RequestLoggingMiddleware(RequestDelegate next, ILogger<RequestLoggingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var sw = Stopwatch.StartNew();
        try
        {
            await next(context);
        }
        finally
        {
            sw.Stop();
            var endpoint = context.GetEndpoint() as RouteEndpoint;
            var route = endpoint?.RoutePattern.RawText ?? "(unmatched)";
            logger.LogInformation("HTTP {Method} {Route} responded {StatusCode} in {ElapsedMs} ms",
                context.Request.Method, route, context.Response.StatusCode, sw.ElapsedMilliseconds);
        }
    }
}

/// <summary>Central exception → JSON envelope mapping. Never returns stack traces.</summary>
public sealed class ExceptionHandlingMiddleware(
    RequestDelegate next,
    ILogger<ExceptionHandlingMiddleware> logger,
    IOptions<JsonOptions> jsonOptions)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            // Client went away; nothing to write.
            if (!context.Response.HasStarted) context.Response.StatusCode = 499;
        }
        catch (Exception ex)
        {
            await HandleAsync(context, ex);
        }
    }

    private async Task HandleAsync(HttpContext context, Exception ex)
    {
        int status;
        string code;
        string message;
        IDictionary<string, string[]>? errors = null;

        switch (ex)
        {
            case AppException app:
                status = app.StatusCode; code = app.Code; message = app.Message; errors = app.Errors;
                if (status >= 500) logger.LogError(ex, "Application error"); else logger.LogInformation("Handled {Code}: {Message}", code, message);
                break;
            case DbUpdateConcurrencyException:
                status = StatusCodes.Status409Conflict; code = "concurrency_conflict";
                message = "The resource was modified by someone else. Reload it and try again.";
                logger.LogInformation("Concurrency conflict");
                break;
            case DbUpdateException dbu when DbExceptionClassifier.IsUniqueViolation(dbu):
                status = StatusCodes.Status409Conflict; code = "duplicate";
                message = "A resource with the same unique values already exists.";
                logger.LogInformation("Unique constraint violation");
                break;
            case BadHttpRequestException bad:
                status = bad.StatusCode; code = status == 413 ? "payload_too_large" : "bad_request";
                message = status == 413 ? "The request body is too large." : "The request could not be read.";
                break;
            case InvalidDataException:
                status = StatusCodes.Status400BadRequest; code = "bad_request"; message = "The request could not be read.";
                break;
            default:
                status = StatusCodes.Status500InternalServerError; code = "server_error";
                message = "An unexpected error occurred. Quote the traceId when reporting this problem.";
                logger.LogError(ex, "Unhandled exception");
                break;
        }

        if (context.Response.HasStarted) return;
        context.Response.Clear();
        context.Response.StatusCode = status;
        context.Response.ContentType = "application/json; charset=utf-8";
        var body = ApiResponse.Fail(message, code, errors, context.TraceIdentifier);
        await JsonSerializer.SerializeAsync(context.Response.Body, body, jsonOptions.Value.SerializerOptions);
    }
}

public static class JsonErrorWriter
{
    /// <summary>Writes an error envelope (used by cookie events, rate limiter and status-code pages).</summary>
    public static async Task WriteAsync(HttpContext context, int status, string code, string message)
    {
        if (context.Response.HasStarted) return;
        context.Response.StatusCode = status;
        context.Response.ContentType = "application/json; charset=utf-8";
        var options = context.RequestServices.GetRequiredService<IOptions<JsonOptions>>().Value.SerializerOptions;
        await JsonSerializer.SerializeAsync(context.Response.Body,
            ApiResponse.Fail(message, code, null, context.TraceIdentifier), options);
    }
}
