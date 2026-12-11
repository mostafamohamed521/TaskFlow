using System.Collections.Concurrent;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.Options;
using TaskFlow.Api.Common.Middleware;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Common.Security;

namespace TaskFlow.Api.Infrastructure.Security;

/// <summary>
/// Enforces per-account fixed-window rate limits in addition to the ASP.NET Core per-IP limiter on
/// sensitive authentication endpoints (login, register, forgot-password, reset-password, resend-verification).
/// </summary>
public sealed class AuthAccountRateLimitFilter(IOptions<SecuritySettings> options, TimeProvider clock) : IAsyncActionFilter
{
    private readonly ConcurrentDictionary<string, (DateTime WindowStart, int Count)> _buckets = new();

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var limit = options.Value.AuthAccountRequestsPerMinute;
        if (limit <= 0)
        {
            await next();
            return;
        }

        string? email = null;
        foreach (var arg in context.ActionArguments.Values)
        {
            if (arg is null) continue;
            var prop = arg.GetType().GetProperty("Email") ?? arg.GetType().GetProperty("NewEmail");
            if (prop?.GetValue(arg) is string s && !string.IsNullOrWhiteSpace(s))
            {
                email = s;
                break;
            }
        }

        if (string.IsNullOrWhiteSpace(email))
        {
            await next();
            return;
        }

        var normalized = TextNormalizer.NormalizeEmail(email);
        var route = context.ActionDescriptor.AttributeRouteInfo?.Template ?? context.HttpContext.Request.Path.Value ?? "auth";
        var key = $"{route}:{normalized}";
        var now = clock.GetUtcNow().UtcDateTime;

        var entry = _buckets.AddOrUpdate(key,
            _ => (now, 1),
            (_, prev) => (now - prev.WindowStart).TotalMinutes >= 1 ? (now, 1) : (prev.WindowStart, prev.Count + 1));

        // Periodically prune stale buckets if the dictionary grows.
        if (_buckets.Count > 5000)
        {
            foreach (var k in _buckets.Keys.Take(500))
                if (_buckets.TryGetValue(k, out var val) && (now - val.WindowStart).TotalMinutes >= 2)
                    _buckets.TryRemove(k, out _);
        }

        if (entry.Count > limit)
        {
            var retryAfter = Math.Max(1, (int)Math.Ceiling(60 - (now - entry.WindowStart).TotalSeconds));
            context.HttpContext.Response.Headers.RetryAfter = retryAfter.ToString();
            await JsonErrorWriter.WriteAsync(context.HttpContext, 429, "rate_limited",
                "Too many attempts for this account. Please wait and try again.");
            return;
        }

        await next();
    }
}
