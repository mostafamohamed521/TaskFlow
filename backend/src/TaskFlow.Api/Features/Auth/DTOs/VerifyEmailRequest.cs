using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Auth;

public sealed class VerifyEmailRequest
{
    [Required] public Guid UserId { get; set; }
    [Required, StringLength(2000)] public string Token { get; set; } = string.Empty;
}
