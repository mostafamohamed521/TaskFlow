using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Clients;

public sealed class CreateClientRequest
{
    [Required] public Guid? WorkspaceId { get; set; }
    [Required, StringLength(200, MinimumLength = 2)] public string DisplayName { get; set; } = string.Empty;
    [StringLength(200)] public string? CompanyName { get; set; }
    [EmailAddress, StringLength(256)] public string? ContactEmail { get; set; }
    [Phone, StringLength(40)] public string? Phone { get; set; }
    [StringLength(4000)] public string? Notes { get; set; }
}
