using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Search;

public sealed class SearchQuery
{
    [Required, StringLength(100, MinimumLength = 2)] public string Q { get; set; } = string.Empty;
    public Guid? WorkspaceId { get; set; }

    /// <summary>Optional comma-separated subset: workspace,project,task,client,deliverable.</summary>
    [StringLength(100)] public string? Types { get; set; }
    [Range(1, 20)] public int Limit { get; set; } = 5;
}
