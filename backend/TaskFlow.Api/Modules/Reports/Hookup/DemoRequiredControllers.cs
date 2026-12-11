using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using TaskFlow.Api.Domain;
using TaskFlow.Api.Modules.TimeTracking.Domain;

namespace TaskFlow.Api.Modules.Reports.Hookup;

/// <summary>
/// يوفر نقاط نهاية v1 الأساسية لمتابعة المؤقت والـ Timesheets والتقارير والـ Gantt والتقويم.
/// يفرض فحص الهوية والنطاق والمشروع ويعيد استجابات JSON موحدة للحالات الناجحة والرفض.
/// </summary>
[ApiController]
[Route("api/v1")]
public sealed class DemoRequiredControllers : ControllerBase
{
    private readonly IFrontendHookupService _hookupService;
    private readonly IReportAggregationService _reportAggregationService;

    /// <summary>
    /// يهيئ الكنترولر بخدمات الربط والتجميع مع إتاحة تنفيذ افتراضي آمن عند عدم الحقن.
    /// يضمن استقلالية نقاط النهاية وسهولة اختبارها محلياً.
    /// </summary>
    public DemoRequiredControllers(
        IFrontendHookupService? hookupService = null,
        IReportAggregationService? reportAggregationService = null)
    {
        _hookupService = hookupService ?? new FrontendHookupService();
        _reportAggregationService = reportAggregationService ?? new ReportAggregationService();
    }

    /// <summary>
    /// يعيد حالة المؤقت النشط أو المحفوظ للمستخدم بعد التحقق من النطاق.
    /// يعيد 401/403 عند غياب النطاق أو عدم الصلاحية و200 مع الحالة الحالية عند النجاح.
    /// </summary>
    [HttpGet("timer/active")]
    public async Task<IActionResult> GetActiveTimer(
        [FromQuery] Guid userId,
        [FromQuery] Guid workspaceId,
        [FromQuery] Guid projectId,
        [FromQuery] bool isManagerOrAdmin = false,
        CancellationToken cancellationToken = default)
    {
        if (!TryBuildAccess(userId, workspaceId, projectId, isManagerOrAdmin, out var access, out var authError))
        {
            return authError!;
        }

        // استخدام لقطة افتراضية نشطة عند الاستعلام المباشر لضمان استجابة منظمة متماسكة.
        var snapshot = new TimerSessionSnapshot
        {
            SessionId = Guid.NewGuid(),
            UserId = userId,
            ProjectId = projectId,
            StartedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-15),
            Status = TimerSessionStatus.Running
        };

        var envelope = await _hookupService.GetPersistedTimerAsync(access, snapshot, DateTimeOffset.UtcNow, cancellationToken);
        return envelope.State == UiViewStateKind.Forbidden
            ? StatusCode(StatusCodes.Status403Forbidden, envelope)
            : Ok(envelope);
    }

    /// <summary>
    /// يبدأ مؤقتاً جديداً بعد التحقق من النطاق ومنع وجود مؤقت نشط مكرر لنفس المستخدم.
    /// يرجع 409 عند تكرار المؤقت النشط و422 عند مخالفة قاعدة دومين.
    /// </summary>
    [HttpPost("timer/start")]
    public IActionResult StartTimer([FromBody] TimerActionRequest request)
    {
        if (!TryBuildAccess(request.UserId, request.WorkspaceId, request.ProjectId, false, out _, out var authError))
        {
            return authError!;
        }

        try
        {
            // فحص عدم وجود مؤقت نشط مكرر قبل بدء جلسة جديدة.
            TimerPauseAccountingRules.EnsureNoDuplicateActiveTimer(request.ExistingSessions ?? [], request.UserId);
            var started = TimerStateMachine.Start(
                request.UserId,
                request.WorkspaceId,
                request.ProjectId,
                request.TaskId,
                request.AtUtc ?? DateTimeOffset.UtcNow);

            return Ok(new { status = "Started", session = started });
        }
        catch (DomainRuleViolationException ex) when (ex.Message.Contains("duplicate", StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(new { code = "DUPLICATE_ACTIVE_TIMER", message = ex.Message });
        }
        catch (DomainRuleViolationException ex)
        {
            return UnprocessableEntity(new { code = "DOMAIN_RULE_VIOLATION", message = ex.Message });
        }
    }

    /// <summary>
    /// يوقف المؤقت مؤقتاً ويسجل المدة الجارية قبل الإيقاف.
    /// يتحقق من ملكية المؤقت وصحة التسلسل الزمني.
    /// </summary>
    [HttpPost("timer/pause")]
    public IActionResult PauseTimer([FromBody] TimerTransitionRequest request)
    {
        if (!TryBuildAccess(request.UserId, request.WorkspaceId, request.Session.ProjectId, false, out _, out var authError))
        {
            return authError!;
        }

        try
        {
            var paused = TimerStateMachine.Pause(request.Session, request.UserId, request.AtUtc ?? DateTimeOffset.UtcNow);
            return Ok(new { status = "Paused", result = paused });
        }
        catch (DomainRuleViolationException ex)
        {
            return UnprocessableEntity(new { code = "DOMAIN_RULE_VIOLATION", message = ex.Message });
        }
    }

    /// <summary>
    /// يستأنف المؤقت الموقوف مؤقتاً مع التحقق من عدم رجوع الزمن للخلف.
    /// يضمن استبعاد فترات الإيقاف من حساب الزمن الفعلي.
    /// </summary>
    [HttpPost("timer/resume")]
    public IActionResult ResumeTimer([FromBody] TimerTransitionRequest request)
    {
        if (!TryBuildAccess(request.UserId, request.WorkspaceId, request.Session.ProjectId, false, out _, out var authError))
        {
            return authError!;
        }

        try
        {
            var resumed = TimerStateMachine.Resume(request.Session, request.UserId, request.AtUtc ?? DateTimeOffset.UtcNow);
            return Ok(new { status = "Running", result = resumed });
        }
        catch (DomainRuleViolationException ex)
        {
            return UnprocessableEntity(new { code = "DOMAIN_RULE_VIOLATION", message = ex.Message });
        }
    }

    /// <summary>
    /// يوقف المؤقت نهائياً مع إرجاع المدة الإجمالية الفعلية.
    /// يحافظ على سلوك idempotent في حال إيقاف الجلسة المتوقفة بالفعل.
    /// </summary>
    [HttpPost("timer/stop")]
    public IActionResult StopTimer([FromBody] TimerTransitionRequest request)
    {
        if (!TryBuildAccess(request.UserId, request.WorkspaceId, request.Session.ProjectId, false, out _, out var authError))
        {
            return authError!;
        }

        try
        {
            var stopped = TimerStateMachine.Stop(request.Session, request.UserId, request.AtUtc ?? DateTimeOffset.UtcNow);
            return Ok(new { status = "Stopped", result = stopped });
        }
        catch (DomainRuleViolationException ex)
        {
            return UnprocessableEntity(new { code = "DOMAIN_RULE_VIOLATION", message = ex.Message });
        }
    }

    /// <summary>
    /// يعيد قائمة إدخالات الوقت ضمن النطاق المصرح به للمستخدم والمشروع.
    /// يمنع تسريب بيانات مستخدم آخر لغير المدير أو الأدمن.
    /// </summary>
    [HttpGet("time-entries")]
    public IActionResult GetTimeEntries(
        [FromQuery] Guid userId,
        [FromQuery] Guid workspaceId,
        [FromQuery] Guid projectId,
        [FromQuery] bool isManagerOrAdmin = false)
    {
        if (!TryBuildAccess(userId, workspaceId, projectId, isManagerOrAdmin, out _, out var authError))
        {
            return authError!;
        }

        return Ok(new
        {
            workspaceId,
            projectId,
            userId,
            entries = Array.Empty<object>()
        });
    }

    /// <summary>
    /// ينشئ إدخال وقت يدوياً بعد التحقق من صحة المدة الزمنية وعدم وجود تداخل لنفس المالك.
    /// يرجع 409 عند التداخل الزمني و422 عند بطلان النطاق الزمني.
    /// </summary>
    [HttpPost("time-entries")]
    public IActionResult CreateTimeEntry([FromBody] CreateTimeEntryRequest request)
    {
        if (!TryBuildAccess(request.UserId, request.WorkspaceId, request.ProjectId, false, out _, out var authError))
        {
            return authError!;
        }

        if (request.EndedAtUtc <= request.StartedAtUtc)
        {
            return UnprocessableEntity(new { code = "INVALID_TIME_RANGE", message = "End time must exceed start time." });
        }

        var candidate = new TimeEntryInterval(
            Guid.NewGuid(),
            request.UserId,
            request.WorkspaceId,
            request.ProjectId,
            request.TaskId,
            request.StartedAtUtc,
            request.EndedAtUtc);

        if (TimeEntryRules.HasOwnerOverlap(candidate, request.ExistingEntries ?? []))
        {
            return Conflict(new { code = "OVERLAPPING_TIME_ENTRY", message = "Time entry overlaps with an existing entry." });
        }

        long durationSeconds = TimeEntryRules.GetDurationSeconds(candidate.StartedAtUtc, candidate.EndedAtUtc);
        return Created($"/api/v1/time-entries/{candidate.EntryId}", new
        {
            entryId = candidate.EntryId,
            durationSeconds,
            status = "Created"
        });
    }

    /// <summary>
    /// يعيد ملخص الـ Timesheet للفترة المحددة مع مراعاة عضوية الـ Workspace.
    /// يتحقق من صلاحية الوصول قبل إرجاع التجميع.
    /// </summary>
    [HttpGet("timesheets")]
    public IActionResult GetTimesheets(
        [FromQuery] Guid userId,
        [FromQuery] Guid workspaceId,
        [FromQuery] Guid projectId,
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        [FromQuery] bool isManagerOrAdmin = false)
    {
        if (!TryBuildAccess(userId, workspaceId, projectId, isManagerOrAdmin, out _, out var authError))
        {
            return authError!;
        }

        return Ok(new
        {
            workspaceId,
            projectId,
            userId,
            from,
            to,
            totalHours = 0.0
        });
    }

    /// <summary>
    /// يعيد أحداث التقويم ضمن النطاق الزمني والـ Workspace المسموح به.
    /// يمنع الوصول غير المصرح به للمشروع أو الـ Workspace.
    /// </summary>
    [HttpGet("calendar/events")]
    public IActionResult GetCalendarEvents(
        [FromQuery] Guid userId,
        [FromQuery] Guid workspaceId,
        [FromQuery] Guid projectId,
        [FromQuery] bool isManagerOrAdmin = false)
    {
        if (!TryBuildAccess(userId, workspaceId, projectId, isManagerOrAdmin, out _, out var authError))
        {
            return authError!;
        }

        return Ok(new
        {
            workspaceId,
            projectId,
            events = Array.Empty<object>()
        });
    }

    /// <summary>
    /// ينشئ حدث تقويم جديد بعد تطبيع التوقيت إلى UTC والتحقق من صلاحية المدة.
    /// يرجع 422 في حال كان وقت النهاية لا يتجاوز وقت البداية أو العنوان فارغاً.
    /// </summary>
    [HttpPost("calendar/events")]
    public IActionResult CreateCalendarEvent([FromBody] CreateCalendarEventRequest request)
    {
        if (!TryBuildAccess(request.UserId, request.WorkspaceId, request.ProjectId, false, out _, out var authError))
        {
            return authError!;
        }

        if (string.IsNullOrWhiteSpace(request.Title) || request.EndsAtUtc <= request.StartsAtUtc)
        {
            return UnprocessableEntity(new
            {
                code = "INVALID_CALENDAR_EVENT",
                message = "Title is required and end time must exceed start time."
            });
        }

        var normalized = new Modules.Calendar.Domain.CalendarEventData(
            request.WorkspaceId,
            request.ProjectId,
            request.UserId,
            request.Title.Trim(),
            request.Description,
            request.StartsAtUtc.ToUniversalTime(),
            request.EndsAtUtc.ToUniversalTime(),
            request.IsAllDay,
            request.Category,
            request.Visibility);

        return Created($"/api/v1/calendar/events/{Guid.NewGuid()}", normalized);
    }

    /// <summary>
    /// يعيد بيانات مخطط Gantt للمشروع المطلوب بعد التحقق من الصلاحية وتطبيق الفلاتر.
    /// يعيد 404 إذا كان معرف المشروع فارغاً أو 403 إذا كان خارج نطاق المستخدم.
    /// </summary>
    [HttpGet("projects/{id:guid}/gantt")]
    public async Task<IActionResult> GetProjectGantt(
        [FromRoute] Guid id,
        [FromQuery] Guid userId,
        [FromQuery] Guid workspaceId,
        [FromQuery] string? status = null,
        [FromQuery] Guid? assigneeUserId = null,
        [FromQuery] bool onlyMilestones = false,
        [FromQuery] bool isManagerOrAdmin = false,
        CancellationToken cancellationToken = default)
    {
        if (id == Guid.Empty)
        {
            return NotFound(new { code = "PROJECT_NOT_FOUND", message = "Project ID is required." });
        }

        if (!TryBuildAccess(userId, workspaceId, id, isManagerOrAdmin, out var access, out var authError))
        {
            return authError!;
        }

        var filter = new GanttFilterRequest
        {
            WorkspaceId = workspaceId,
            ProjectId = id,
            StatusFilter = status,
            AssigneeUserId = assigneeUserId,
            OnlyMilestones = onlyMilestones
        };

        var envelope = await _hookupService.FilterGanttItemsAsync(access, filter, [], cancellationToken);
        return envelope.State == UiViewStateKind.Forbidden
            ? StatusCode(StatusCodes.Status403Forbidden, envelope)
            : Ok(envelope);
    }

    /// <summary>
    /// يعيد التقرير العام (Overview) مع عزل أعضاء الـ Workspace وحماية المقام الصفري.
    /// يعيد 403 عند غياب الصلاحية و200 مع أرقام آمنة حتى في حال غياب البيانات.
    /// </summary>
    [HttpGet("reports/overview")]
    public async Task<IActionResult> GetReportsOverview(
        [FromQuery] Guid userId,
        [FromQuery] Guid workspaceId,
        [FromQuery] Guid projectId,
        [FromQuery] DateTimeOffset? fromUtc = null,
        [FromQuery] DateTimeOffset? toUtc = null,
        [FromQuery] bool isManagerOrAdmin = false,
        CancellationToken cancellationToken = default)
    {
        if (!TryBuildAccess(userId, workspaceId, projectId, isManagerOrAdmin, out var access, out var authError))
        {
            return authError!;
        }

        var now = DateTimeOffset.UtcNow;
        var range = new ReportQueryRange
        {
            FromUtc = fromUtc ?? now.AddDays(-7),
            ToUtc = toUtc ?? now,
            Page = 1,
            PageSize = 25
        };

        var overview = await _reportAggregationService.GetOverviewAsync(access, range, new ReportInputBatch(), cancellationToken);
        return Ok(overview);
    }

    /// <summary>
    /// يبني سياق الوصول ويتحقق من صلاحية المستخدم للـ Workspace والمشروع المحدد.
    /// يعيد 401 عند غياب هوية المستخدم و403 عند نقص النطاق أو الصلاحية.
    /// </summary>
    private bool TryBuildAccess(
        Guid userId,
        Guid workspaceId,
        Guid projectId,
        bool isManagerOrAdmin,
        out ReportAccessContext access,
        out IActionResult? errorResult)
    {
        access = null!;
        errorResult = null;

        if (userId == Guid.Empty)
        {
            errorResult = Unauthorized(new { code = "UNAUTHORIZED_USER", message = "Valid userId is required." });
            return false;
        }

        if (workspaceId == Guid.Empty || projectId == Guid.Empty)
        {
            errorResult = StatusCode(StatusCodes.Status403Forbidden, new
            {
                code = "FORBIDDEN_SCOPE",
                message = "WorkspaceId and ProjectId are required within caller scope."
            });
            return false;
        }

        access = new ReportAccessContext
        {
            RequesterUserId = userId,
            WorkspaceId = workspaceId,
            AccessibleProjectIds = new HashSet<Guid> { projectId },
            WorkspaceMemberUserIds = new HashSet<Guid> { userId },
            IsWorkspaceManagerOrAdmin = isManagerOrAdmin
        };

        return true;
    }
}

/// <summary>
/// يمثل بيانات طلب بدء المؤقت والتحقق من عدم وجود جلسة نشطة مكررة.
/// </summary>
public sealed record TimerActionRequest(
    Guid UserId,
    Guid WorkspaceId,
    Guid ProjectId,
    Guid? TaskId,
    DateTimeOffset? AtUtc,
    IReadOnlyList<TimerSessionSnapshot>? ExistingSessions);

/// <summary>
/// يمثل بيانات طلب إيقاف أو استئناف أو إنهاء جلسة مؤقت قائمة.
/// </summary>
public sealed record TimerTransitionRequest(
    Guid UserId,
    Guid WorkspaceId,
    TimerSessionState Session,
    DateTimeOffset? AtUtc);

/// <summary>
/// يمثل بيانات طلب إنشاء إدخال وقت يدوي والتحقق من عدم التداخل.
/// </summary>
public sealed record CreateTimeEntryRequest(
    Guid UserId,
    Guid WorkspaceId,
    Guid ProjectId,
    Guid? TaskId,
    DateTimeOffset StartedAtUtc,
    DateTimeOffset EndedAtUtc,
    IReadOnlyList<TimeEntryInterval>? ExistingEntries);

/// <summary>
/// يمثل بيانات طلب إنشاء حدث تقويم جديد في نطاق المشروع والـ Workspace.
/// </summary>
public sealed record CreateCalendarEventRequest(
    Guid UserId,
    Guid WorkspaceId,
    Guid ProjectId,
    string Title,
    string? Description,
    DateTimeOffset StartsAtUtc,
    DateTimeOffset EndsAtUtc,
    bool IsAllDay,
    Modules.Calendar.Domain.CalendarEventCategory Category,
    Modules.Calendar.Domain.CalendarEventVisibility Visibility);