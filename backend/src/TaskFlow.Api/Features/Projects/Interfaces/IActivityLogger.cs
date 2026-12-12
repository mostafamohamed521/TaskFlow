using System.Text.Json;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Data;

namespace TaskFlow.Api.Features.Projects;

/// <summary>Adds activity rows to the current unit of work; the calling service decides when to SaveChanges.</summary>
public interface IActivityLogger
{
    void Log(Guid workspaceId, Guid? projectId, Guid? taskId, string actionType, string summary, object? details = null);
}
