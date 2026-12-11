using TaskFlow.Api.Domain;

namespace TaskFlow.Api.Modules.Reports;

public sealed class ReportAggregationService : IReportAggregationService
{
    private const int MaxPageSize = 200;

    public Task<OverviewReportDto> GetOverviewAsync(
        ReportAccessContext access,
        ReportQueryRange range,
        ReportInputBatch batch,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ValidateAccessAndRange(access, range);

        List<ReportTimeEntrySlice> scopedEntries = FilterScopedEntries(access, range, batch.TimeEntries);
        List<ReportTaskSlice> scopedTasks = FilterScopedTasks(access, batch.Tasks);

        int totalTasks = scopedTasks.Count;
        int completedTasks = scopedTasks.Count(t => IsCompleted(t.Status));
        int overdueTasks = scopedTasks.Count(t => !IsCompleted(t.Status) && t.DueAtUtc.HasValue && t.DueAtUtc.Value < range.ToUtc);

        double totalHours = scopedEntries.Sum(GetClampedHours);
        double billableHours = scopedEntries.Where(e => e.IsBillable).Sum(GetClampedHours);
        double completionRate = totalTasks == 0 ? 0.0 : Math.Round((completedTasks * 100.0) / totalTasks, 2);

        return Task.FromResult(new OverviewReportDto
        {
            WorkspaceId = access.WorkspaceId,
            FromUtc = range.FromUtc,
            ToUtc = range.ToUtc,
            TotalProjectsInScope = access.AccessibleProjectIds.Count,
            TotalTasks = totalTasks,
            CompletedTasks = completedTasks,
            OverdueTasks = overdueTasks,
            TotalTrackedHours = Math.Round(totalHours, 2),
            BillableHours = Math.Round(billableHours, 2),
            CompletionRatePercent = completionRate
        });
    }

    public Task<PagedResult<ProjectProgressItemDto>> GetProjectProgressAsync(
        ReportAccessContext access,
        ReportQueryRange range,
        ReportInputBatch batch,
        Guid? projectFilterId = null,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ValidateAccessAndRange(access, range);

        if (projectFilterId.HasValue && !access.AccessibleProjectIds.Contains(projectFilterId.Value))
        {
            throw new DomainRuleViolationException("Project is outside caller scope.");
        }

        Guid[] targetProjects = projectFilterId.HasValue
            ? [projectFilterId.Value]
            : access.AccessibleProjectIds.OrderBy(id => id).ToArray();

        List<ReportTimeEntrySlice> scopedEntries = FilterScopedEntries(access, range, batch.TimeEntries);
        List<ReportTaskSlice> scopedTasks = FilterScopedTasks(access, batch.Tasks);

        List<ProjectProgressItemDto> items = targetProjects.Select(projectId =>
        {
            List<ReportTaskSlice> pTasks = scopedTasks.Where(t => t.ProjectId == projectId).ToList();
            int total = pTasks.Count;
            int completed = pTasks.Count(t => IsCompleted(t.Status));
            int open = total - completed;
            double pct = total == 0 ? 0.0 : Math.Round((completed * 100.0) / total, 2);
            double hours = Math.Round(scopedEntries.Where(e => e.ProjectId == projectId).Sum(GetClampedHours), 2);

            return new ProjectProgressItemDto
            {
                ProjectId = projectId,
                TotalTasks = total,
                CompletedTasks = completed,
                OpenTasks = open,
                ProgressPercent = pct,
                TrackedHours = hours
            };
        }).ToList();

        return Task.FromResult(Paginate(items, range));
    }

    public Task<PagedResult<TimeReportItemDto>> GetTimeReportAsync(
        ReportAccessContext access,
        ReportQueryRange range,
        ReportInputBatch batch,
        Guid? userFilterId = null,
        Guid? projectFilterId = null,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ValidateAccessAndRange(access, range);

        if (projectFilterId.HasValue && !access.AccessibleProjectIds.Contains(projectFilterId.Value))
        {
            throw new DomainRuleViolationException("Project is outside caller scope.");
        }

        if (userFilterId.HasValue)
        {
            if (!access.WorkspaceMemberUserIds.Contains(userFilterId.Value))
            {
                throw new DomainRuleViolationException("User is outside workspace scope.");
            }

            if (!access.IsWorkspaceManagerOrAdmin && userFilterId.Value != access.RequesterUserId)
            {
                throw new DomainRuleViolationException("Non-managers can only view their own time entries.");
            }
        }

        IEnumerable<ReportTimeEntrySlice> scopedEntries = FilterScopedEntries(access, range, batch.TimeEntries)
            .Where(e => !projectFilterId.HasValue || e.ProjectId == projectFilterId.Value)
            .Where(e => !userFilterId.HasValue || e.UserId == userFilterId.Value);

        List<TimeReportItemDto> items = scopedEntries
            .GroupBy(e => (e.UserId, e.ProjectId))
            .OrderBy(g => g.Key.UserId)
            .ThenBy(g => g.Key.ProjectId)
            .Select(g =>
            {
                double totalH = g.Sum(GetClampedHours);
                double billableH = g.Where(x => x.IsBillable).Sum(GetClampedHours);
                double nonBillableH = Math.Max(0.0, totalH - billableH);

                return new TimeReportItemDto
                {
                    UserId = g.Key.UserId,
                    ProjectId = g.Key.ProjectId,
                    TotalHours = Math.Round(totalH, 2),
                    BillableHours = Math.Round(billableH, 2),
                    NonBillableHours = Math.Round(nonBillableH, 2),
                    EntriesCount = g.Count()
                };
            })
            .ToList();

        return Task.FromResult(Paginate(items, range));
    }

    public Task<PagedResult<TeamWorkloadItemDto>> GetTeamWorkloadAsync(
        ReportAccessContext access,
        ReportQueryRange range,
        ReportInputBatch batch,
        double capacityHoursPerPeriod = 40.0,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ValidateAccessAndRange(access, range);

        if (!access.IsWorkspaceManagerOrAdmin)
        {
            throw new DomainRuleViolationException("Team workload requires manager or admin scope.");
        }

        if (double.IsNaN(capacityHoursPerPeriod) || double.IsInfinity(capacityHoursPerPeriod) || capacityHoursPerPeriod <= 0)
        {
            throw new DomainRuleViolationException("Capacity must be a positive finite number.");
        }

        List<ReportTimeEntrySlice> scopedEntries = FilterScopedEntries(access, range, batch.TimeEntries);
        List<ReportTaskSlice> scopedTasks = FilterScopedTasks(access, batch.Tasks);

        List<TeamWorkloadItemDto> items = access.WorkspaceMemberUserIds
            .OrderBy(id => id)
            .Select(userId =>
            {
                List<ReportTaskSlice> uTasks = scopedTasks.Where(t => t.AssigneeUserId == userId).ToList();
                int assigned = uTasks.Count;
                int completed = uTasks.Count(t => IsCompleted(t.Status));
                int overdue = uTasks.Count(t => !IsCompleted(t.Status) && t.DueAtUtc.HasValue && t.DueAtUtc.Value < range.ToUtc);
                double hours = scopedEntries.Where(e => e.UserId == userId).Sum(GetClampedHours);
                double ratio = Math.Round(hours / capacityHoursPerPeriod, 4);

                return new TeamWorkloadItemDto
                {
                    UserId = userId,
                    AssignedTasksCount = assigned,
                    CompletedTasksCount = completed,
                    OverdueTasksCount = overdue,
                    TrackedHours = Math.Round(hours, 2),
                    UtilizationRatio = ratio
                };
            })
            .ToList();

        return Task.FromResult(Paginate(items, range));
    }

    public Task<ProductivitySummaryDto> GetProductivityAsync(
        ReportAccessContext access,
        ReportQueryRange range,
        ReportInputBatch batch,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ValidateAccessAndRange(access, range);

        List<ReportTimeEntrySlice> scopedEntries = FilterScopedEntries(access, range, batch.TimeEntries);
        List<ReportTaskSlice> scopedTasks = FilterScopedTasks(access, batch.Tasks);

        int completedTasks = scopedTasks.Count(t => IsCompleted(t.Status));
        double totalHours = scopedEntries.Sum(GetClampedHours);
        double billableHours = scopedEntries.Where(e => e.IsBillable).Sum(GetClampedHours);

        double tasksPerHour = totalHours <= 0.0 ? 0.0 : Math.Round(completedTasks / totalHours, 4);
        double avgHoursPerTask = completedTasks == 0 ? 0.0 : Math.Round(totalHours / completedTasks, 4);
        double billableShare = totalHours <= 0.0 ? 0.0 : Math.Round((billableHours * 100.0) / totalHours, 2);

        return Task.FromResult(new ProductivitySummaryDto
        {
            WorkspaceId = access.WorkspaceId,
            FromUtc = range.FromUtc,
            ToUtc = range.ToUtc,
            CompletedTasks = completedTasks,
            TotalTrackedHours = Math.Round(totalHours, 2),
            TasksPerTrackedHour = tasksPerHour,
            AverageHoursPerCompletedTask = avgHoursPerTask,
            BillableSharePercent = billableShare
        });
    }

    public ReportExportDecision EvaluateExport(
        ReportAccessContext access,
        ReportExportFormat format,
        int estimatedRowCount,
        int maxAllowedRows = 5000)
    {
        ArgumentNullException.ThrowIfNull(access);

        if (access.RequesterUserId == Guid.Empty || access.WorkspaceId == Guid.Empty)
        {
            throw new DomainRuleViolationException("Requester and workspace IDs are required.");
        }

        if (estimatedRowCount < 0 || maxAllowedRows <= 0)
        {
            throw new DomainRuleViolationException("Row counts must be valid positive values.");
        }

        if (!access.IsWorkspaceManagerOrAdmin && format == ReportExportFormat.Csv)
        {
            return new ReportExportDecision
            {
                Allowed = false,
                Format = format,
                ReasonCode = "EXPORT_MANAGER_REQUIRED"
            };
        }

        if (estimatedRowCount > maxAllowedRows)
        {
            return new ReportExportDecision
            {
                Allowed = false,
                Format = format,
                ReasonCode = "EXPORT_ROW_LIMIT_EXCEEDED"
            };
        }

        return new ReportExportDecision
        {
            Allowed = true,
            Format = format,
            ReasonCode = "EXPORT_ALLOWED"
        };
    }

    private static void ValidateAccessAndRange(ReportAccessContext access, ReportQueryRange range)
    {
        ArgumentNullException.ThrowIfNull(access);
        ArgumentNullException.ThrowIfNull(range);

        if (access.RequesterUserId == Guid.Empty || access.WorkspaceId == Guid.Empty)
        {
            throw new DomainRuleViolationException("Invalid requester or workspace context.");
        }

        if (range.ToUtc <= range.FromUtc)
        {
            throw new DomainRuleViolationException("ToUtc must be greater than FromUtc.");
        }

        if (range.Page < 1 || range.PageSize < 1 || range.PageSize > MaxPageSize)
        {
            throw new DomainRuleViolationException($"Page must be >= 1 and PageSize must be between 1 and {MaxPageSize}.");
        }
    }

    private static List<ReportTimeEntrySlice> FilterScopedEntries(
        ReportAccessContext access,
        ReportQueryRange range,
        IEnumerable<ReportTimeEntrySlice> entries)
    {
        return entries
            .Where(e => access.AccessibleProjectIds.Contains(e.ProjectId))
            .Where(e => access.WorkspaceMemberUserIds.Contains(e.UserId))
            .Where(e => access.IsWorkspaceManagerOrAdmin || e.UserId == access.RequesterUserId)
            .Where(e => e.EndedAtUtc > e.StartedAtUtc)
            .Where(e => e.StartedAtUtc < range.ToUtc && e.EndedAtUtc > range.FromUtc)
            .ToList();
    }

    private static List<ReportTaskSlice> FilterScopedTasks(
        ReportAccessContext access,
        IEnumerable<ReportTaskSlice> tasks)
    {
        return tasks
            .Where(t => access.AccessibleProjectIds.Contains(t.ProjectId))
            .Where(t => !t.AssigneeUserId.HasValue || access.WorkspaceMemberUserIds.Contains(t.AssigneeUserId.Value))
            .ToList();
    }

    private static double GetClampedHours(ReportTimeEntrySlice entry)
    {
        TimeSpan duration = entry.EndedAtUtc - entry.StartedAtUtc;
        return duration > TimeSpan.Zero ? duration.TotalHours : 0.0;
    }

    private static bool IsCompleted(string? status) =>
        string.Equals(status, "Done", StringComparison.OrdinalIgnoreCase) ||
        string.Equals(status, "Completed", StringComparison.OrdinalIgnoreCase);

    private static PagedResult<T> Paginate<T>(IReadOnlyList<T> items, ReportQueryRange range)
    {
        List<T> pagedItems = items
            .Skip((range.Page - 1) * range.PageSize)
            .Take(range.PageSize)
            .ToList();

        return new PagedResult<T>
        {
            Items = pagedItems,
            Page = range.Page,
            PageSize = range.PageSize,
            TotalCount = items.Count
        };
    }
}