using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Common.Authorization;

/// <summary>
/// Global anti-CSRF guard for cookie-authenticated APIs. Every unsafe method (POST/PUT/PATCH/DELETE)
/// must carry the <c>X-XSRF-TOKEN</c> header issued by <c>GET /api/v1/auth/csrf-token</c>
/// (or returned by login). Endpoints marked <see cref="SkipCsrfAttribute"/> are exempt.
/// Login and register are <b>not</b> exempt (login-CSRF protection).
/// </summary>
public sealed class CsrfProtectionFilter(IAntiforgery antiforgery, ILogger<CsrfProtectionFilter> logger) : IAsyncAuthorizationFilter
{
    public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
    {
        var method = context.HttpContext.Request.Method;
        if (HttpMethods.IsGet(method) || HttpMethods.IsHead(method) || HttpMethods.IsOptions(method) || HttpMethods.IsTrace(method))
            return;

        if (context.ActionDescriptor.EndpointMetadata.OfType<SkipCsrfAttribute>().Any())
            return;

        try
        {
            await antiforgery.ValidateRequestAsync(context.HttpContext);
        }
        catch (AntiforgeryValidationException)
        {
            logger.LogInformation("CSRF validation failed for {Method}", method);
            context.Result = new ObjectResult(ApiResponse.Fail(
                "Missing or invalid CSRF token. Fetch a token from GET /api/v1/auth/csrf-token and send it in the X-XSRF-TOKEN header.",
                "csrf_invalid", null, context.HttpContext.TraceIdentifier))
            { StatusCode = StatusCodes.Status400BadRequest };
        }
    }
}

/// <summary>Exempts an action from CSRF validation. Only used for the token bootstrap endpoint.</summary>
[AttributeUsage(AttributeTargets.Method | AttributeTargets.Class)]
public sealed class SkipCsrfAttribute : Attribute;
