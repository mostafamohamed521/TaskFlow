using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Calendar;

/// <summary><c>Workspace</c>: visible to workspace members (and project viewers when linked to a project). <c>Private</c>: creator only.</summary>
public enum CalendarEventVisibility { Workspace, Private }
