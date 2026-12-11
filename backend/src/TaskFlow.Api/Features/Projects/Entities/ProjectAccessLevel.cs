using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Projects;

/// <summary>Explicit per-project access, ordered from most to least privileged.</summary>
public enum ProjectAccessLevel { Manager = 0, Editor = 1, Viewer = 2 }
