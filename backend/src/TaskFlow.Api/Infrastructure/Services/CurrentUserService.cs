using System.Security.Claims;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;

namespace TaskFlow.Api.Infrastructure.Services;

public sealed class CurrentUserService(IHttpContextAccessor accessor) : ICurrentUser
{
    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;

    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;

    public Guid? UserIdOrNull
    {
        get
        {
            if (!IsAuthenticated) return null;
            var raw = Principal!.FindFirstValue(ClaimTypes.NameIdentifier);
            return Guid.TryParse(raw, out var id) ? id : null;
        }
    }

    public Guid UserId => UserIdOrNull ?? throw new UnauthorizedAppException();

    public string? Email => IsAuthenticated ? Principal!.FindFirstValue(ClaimTypes.Email) : null;
}
