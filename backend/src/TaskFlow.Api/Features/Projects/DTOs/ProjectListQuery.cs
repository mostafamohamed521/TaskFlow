using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

public sealed class ProjectListQuery : PageQuery
{
    /// <summary>Restrict to a workspace (required on the workspace-scoped route, optional on /projects).</summary>
    public Guid? WorkspaceId { get; set; }

    /// <summary>null/false = active (non-archived) projects, true = archived projects only.</summary>
    public bool? Archived { get; set; }
    public ProjectStatus? Status { get; set; }
    public Priority? Priority { get; set; }
    public ProjectVisibility? Visibility { get; set; }
    public DateOnly? DueFrom { get; set; }
    public DateOnly? DueTo { get; set; }

    /// <summary>Only projects where the caller is an explicit project member.</summary>
    public bool? MineOnly { get; set; }
}
