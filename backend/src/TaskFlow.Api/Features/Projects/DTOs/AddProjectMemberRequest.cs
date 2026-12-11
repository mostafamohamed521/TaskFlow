using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

public sealed class AddProjectMemberRequest
{
    [Required] public Guid? UserId { get; set; }
    public ProjectAccessLevel AccessLevel { get; set; } = ProjectAccessLevel.Editor;
}
