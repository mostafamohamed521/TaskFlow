using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Auth;

public sealed class ConfirmEmailChangeRequest
{
    [Required] public Guid UserId { get; set; }
    [Required, EmailAddress, StringLength(256)] public string NewEmail { get; set; } = string.Empty;
    [Required, StringLength(2000)] public string Token { get; set; } = string.Empty;
}
