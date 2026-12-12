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

/// <summary>Global navigation search. Every result set is built from the caller's permission-filtered queries.</summary>
public sealed class SearchService(TaskFlowDbContext db, ICurrentUser currentUser, IAccessService access) : ISearchService
{
    public async Task<SearchResultDto> SearchAsync(SearchQuery query, CancellationToken ct)
    {
        var me = currentUser.UserId;
        var term = query.Q.Trim();
        var limit = Math.Clamp(query.Limit, 1, 20);
        var types = ParseTypes(query.Types);
        if (query.WorkspaceId is { } wsCheck) await access.RequireWorkspaceAsync(wsCheck, WorkspaceAction.View, ct);

        var hits = new List<SearchHitDto>();
        var memberships = db.WorkspaceMembers.AsNoTracking().Where(m => m.UserId == me);
        if (query.WorkspaceId is { } wsf) memberships = memberships.Where(m => m.WorkspaceId == wsf);

        if (types.Contains(SearchResultType.Workspace))
        {
            var ws = await memberships.Where(m => m.Workspace!.Name.Contains(term)).OrderBy(m => m.Workspace!.Name).Take(limit)
                .Select(m => new { m.WorkspaceId, m.Workspace!.Name, m.Role }).ToListAsync(ct);
            hits.AddRange(ws.Select(w => new SearchHitDto(SearchResultType.Workspace, w.WorkspaceId, w.Name, w.Role.ToString(), w.WorkspaceId, null, $"/workspaces/{w.WorkspaceId}")));
        }

        var visible = access.VisibleProjects(me);
        if (query.WorkspaceId is { } wsp) visible = visible.Where(p => p.WorkspaceId == wsp);

        if (types.Contains(SearchResultType.Project))
        {
            var projects = await visible.AsNoTracking().Where(p => p.Name.Contains(term) || (p.Description != null && p.Description.Contains(term)))
                .OrderBy(p => p.IsArchived).ThenBy(p => p.Name).Take(limit)
                .Select(p => new { p.Id, p.Name, p.WorkspaceId, WorkspaceName = p.Workspace!.Name, p.IsArchived }).ToListAsync(ct);
            hits.AddRange(projects.Select(p => new SearchHitDto(SearchResultType.Project, p.Id, p.Name,
                p.IsArchived ? $"{p.WorkspaceName} · archived" : p.WorkspaceName, p.WorkspaceId, p.Id, $"/projects/{p.Id}")));
        }

        if (types.Contains(SearchResultType.Task))
        {
            var tasks = await db.Tasks.AsNoTracking().Where(t => visible.Any(p => p.Id == t.ProjectId) && t.Title.Contains(term))
                .OrderBy(t => t.IsArchived).ThenByDescending(t => t.UpdatedAt).Take(limit)
                .Select(t => new { t.Id, t.Title, t.ProjectId, ProjectName = t.Project!.Name, t.Project.WorkspaceId, t.Status }).ToListAsync(ct);
            hits.AddRange(tasks.Select(t => new SearchHitDto(SearchResultType.Task, t.Id, t.Title, $"{t.ProjectName} · {t.Status}", t.WorkspaceId, t.ProjectId, $"/tasks/{t.Id}")));
        }

        if (types.Contains(SearchResultType.Client))
        {
            // Clients are visible to workspace Owner/Admin/Member (never to Viewers or client users).
            var clientWorkspaces = memberships.Where(m => m.Role != WorkspaceRole.Viewer).Select(m => m.WorkspaceId);
            var clients = await db.Clients.AsNoTracking()
                .Where(c => clientWorkspaces.Contains(c.WorkspaceId) && (c.DisplayName.Contains(term) || (c.CompanyName != null && c.CompanyName.Contains(term))))
                .OrderBy(c => c.DisplayName).Take(limit)
                .Select(c => new { c.Id, c.DisplayName, c.CompanyName, c.WorkspaceId }).ToListAsync(ct);
            hits.AddRange(clients.Select(c => new SearchHitDto(SearchResultType.Client, c.Id, c.DisplayName, c.CompanyName, c.WorkspaceId, null, $"/clients/{c.Id}")));
        }

        if (types.Contains(SearchResultType.Deliverable))
        {
            var deliverables = await db.Deliverables.AsNoTracking().Where(d => visible.Any(p => p.Id == d.ProjectId) && d.Title.Contains(term))
                .OrderByDescending(d => d.UpdatedAt).Take(limit)
                .Select(d => new { d.Id, d.Title, d.ProjectId, ProjectName = d.Project!.Name, d.Project.WorkspaceId, d.Status }).ToListAsync(ct);
            hits.AddRange(deliverables.Select(d => new SearchHitDto(SearchResultType.Deliverable, d.Id, d.Title, $"{d.ProjectName} · {d.Status}", d.WorkspaceId, d.ProjectId, $"/deliverables/{d.Id}")));
        }

        return new SearchResultDto(term, hits);
    }

    internal static HashSet<SearchResultType> ParseTypes(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return [.. Enum.GetValues<SearchResultType>()];
        var set = new HashSet<SearchResultType>();
        foreach (var part in raw.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            if (Enum.TryParse<SearchResultType>(part, ignoreCase: true, out var t)) set.Add(t);
        return set.Count == 0 ? [.. Enum.GetValues<SearchResultType>()] : set;
    }
}
