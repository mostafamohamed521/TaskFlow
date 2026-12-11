using TaskFlow.Api.Domain;

namespace TaskFlow.Api.Modules.Reports;

public sealed class ReportPrivacyAndPerformanceService : IReportPrivacyAndPerformanceService
{
    public Task<AuthorizedReportQueryScope> AuthorizeAndNormalizeAsync(
        ReportAccessContext access,
        ReportQueryRange range,
        ReportQueryPolicy? policy = null,
        Guid? targetUserId = null,
        Guid? targetProjectId = null,
        bool requiresTeamPrivilege = false,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ArgumentNullException.ThrowIfNull(access);
        ArgumentNullException.ThrowIfNull(range);

        ReportQueryPolicy effectivePolicy = policy ?? new ReportQueryPolicy();

        if (access.RequesterUserId == Guid.Empty || access.WorkspaceId == Guid.Empty)
        {
            throw new DomainRuleViolationException("Authenticated requester and workspace scope are required.");
        }

        if (range.ToUtc <= range.FromUtc)
        {
            throw new DomainRuleViolationException("Report end timestamp must be greater than start timestamp.");
        }

        double rangeDays = (range.ToUtc - range.FromUtc).TotalDays;
        if (rangeDays > effectivePolicy.MaxRangeDays)
        {
            throw new DomainRuleViolationException($"Report date range exceeds maximum allowed window of {effectivePolicy.MaxRangeDays} days.");
        }

        if (range.Page < 1 || range.PageSize < 1 || range.PageSize > effectivePolicy.MaxPageSize)
        {
            throw new DomainRuleViolationException($"Page must be >= 1 and PageSize must be between 1 and {effectivePolicy.MaxPageSize}.");
        }

        if (requiresTeamPrivilege && !access.IsWorkspaceManagerOrAdmin)
        {
            throw new DomainRuleViolationException("Team-level report metrics require workspace manager or admin privileges.");
        }

        HashSet<Guid> allowedProjects = access.AccessibleProjectIds
            .Where(id => id != Guid.Empty)
            .ToHashSet();

        if (targetProjectId.HasValue)
        {
            if (targetProjectId.Value == Guid.Empty || !allowedProjects.Contains(targetProjectId.Value))
            {
                throw new DomainRuleViolationException("Requested project is outside authorized scope.");
            }

            allowedProjects = [targetProjectId.Value];
        }

        HashSet<Guid> allowedUsers = access.WorkspaceMemberUserIds
            .Where(id => id != Guid.Empty)
            .ToHashSet();

        if (!access.IsWorkspaceManagerOrAdmin)
        {
            allowedUsers.IntersectWith([access.RequesterUserId]);
        }

        if (targetUserId.HasValue)
        {
            if (targetUserId.Value == Guid.Empty || !allowedUsers.Contains(targetUserId.Value))
            {
                throw new DomainRuleViolationException("Requested user is outside authorized workspace or owner scope.");
            }

            allowedUsers = [targetUserId.Value];
        }

        return Task.FromResult(new AuthorizedReportQueryScope
        {
            RequesterUserId = access.RequesterUserId,
            WorkspaceId = access.WorkspaceId,
            AllowedProjectIds = allowedProjects,
            AllowedWorkspaceMemberIds = allowedUsers,
            CanViewTeamMetrics = access.IsWorkspaceManagerOrAdmin,
            FromUtc = range.FromUtc,
            ToUtc = range.ToUtc,
            Page = range.Page,
            PageSize = range.PageSize,
            UseAsNoTracking = effectivePolicy.RequireAsNoTrackingForReads
        });
    }

    public Task<IReadOnlyList<ProjectedTimeEntryRow>> ProjectScopedTimeEntriesAsync(
        AuthorizedReportQueryScope scope,
        IQueryable<ReportTimeEntrySlice> sourceEntries,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ArgumentNullException.ThrowIfNull(scope);
        ArgumentNullException.ThrowIfNull(sourceEntries);

        if (scope.AllowedProjectIds.Count == 0 || scope.AllowedWorkspaceMemberIds.Count == 0)
        {
            return Task.FromResult<IReadOnlyList<ProjectedTimeEntryRow>>([]);
        }

        List<ProjectedTimeEntryRow> rows = sourceEntries
            .Where(e => scope.AllowedProjectIds.Contains(e.ProjectId))
            .Where(e => scope.AllowedWorkspaceMemberIds.Contains(e.UserId))
            .Where(e => e.EndedAtUtc > e.StartedAtUtc)
            .Where(e => e.StartedAtUtc < scope.ToUtc && e.EndedAtUtc > scope.FromUtc)
            .OrderBy(e => e.StartedAtUtc)
            .ThenBy(e => e.EntryId)
            .Select(e => new ProjectedTimeEntryRow
            {
                EntryId = e.EntryId,
                UserId = e.UserId,
                ProjectId = e.ProjectId,
                StartedAtUtc = e.StartedAtUtc,
                EndedAtUtc = e.EndedAtUtc,
                IsBillable = e.IsBillable
            })
            .ToList();

        return Task.FromResult<IReadOnlyList<ProjectedTimeEntryRow>>(rows);
    }

    public Task<IReadOnlyList<ProjectedTaskRow>> ProjectScopedTasksAsync(
        AuthorizedReportQueryScope scope,
        IQueryable<ReportTaskSlice> sourceTasks,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ArgumentNullException.ThrowIfNull(scope);
        ArgumentNullException.ThrowIfNull(sourceTasks);

        if (scope.AllowedProjectIds.Count == 0)
        {
            return Task.FromResult<IReadOnlyList<ProjectedTaskRow>>([]);
        }

        List<ProjectedTaskRow> rows = sourceTasks
            .Where(t => scope.AllowedProjectIds.Contains(t.ProjectId))
            .Where(t => !t.AssigneeUserId.HasValue || scope.AllowedWorkspaceMemberIds.Contains(t.AssigneeUserId.Value))
            .OrderBy(t => t.TaskId)
            .Select(t => new ProjectedTaskRow
            {
                TaskId = t.TaskId,
                ProjectId = t.ProjectId,
                AssigneeUserId = t.AssigneeUserId,
                Status = t.Status,
                DueAtUtc = t.DueAtUtc
            })
            .ToList();

        return Task.FromResult<IReadOnlyList<ProjectedTaskRow>>(rows);
    }
}