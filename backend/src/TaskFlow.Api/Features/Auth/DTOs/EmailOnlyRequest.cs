using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Auth;

public sealed class EmailOnlyRequest
{
    [Required, EmailAddress, StringLength(256)]
    public string Email { get; set; } = string.Empty;
}
