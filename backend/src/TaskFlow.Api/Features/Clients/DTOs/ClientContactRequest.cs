using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Clients;

public sealed class ClientContactRequest
{
    [Required, StringLength(100, MinimumLength = 2)] public string FullName { get; set; } = string.Empty;
    [EmailAddress, StringLength(256)] public string? Email { get; set; }
    [Phone, StringLength(40)] public string? Phone { get; set; }
    [StringLength(100)] public string? Title { get; set; }
    public bool IsPrimary { get; set; }
}
