using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Users;

namespace TaskFlow.Api.Features.Workspaces;

public sealed class TransferOwnershipRequest
{
    [Required] public Guid? NewOwnerUserId { get; set; }
    public string? RowVersion { get; set; }
    [StringLength(128)] public string? CurrentPassword { get; set; }
    [StringLength(32)] public string? TwoFactorCode { get; set; }
}
