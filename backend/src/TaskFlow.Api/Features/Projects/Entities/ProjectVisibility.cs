using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

/// <summary>
/// <c>Workspace</c>: every workspace member can see the project (Members/Viewers read-only unless they are project members).
/// <c>Private</c>: only workspace Owner/Admin and explicit project members can see it.
/// </summary>
public enum ProjectVisibility { Workspace, Private }
