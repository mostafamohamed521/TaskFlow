using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;

namespace TaskFlow.Api.Features.Workspaces;

/// <summary>Per-workspace role. Ordered from most to least privileged — do not reorder.</summary>
public enum WorkspaceRole { Owner = 0, Admin = 1, Member = 2, Viewer = 3 }
