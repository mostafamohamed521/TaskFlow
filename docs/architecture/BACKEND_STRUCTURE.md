# Backend structure

Single ASP.NET Core API host (`backend/src/TaskFlow.Api`), one `TaskFlowDbContext`, feature folders as organisational
boundaries (not services). There is no MediatR, no CQRS and no separate class-library projects.

```text
backend/
├── TaskFlow.slnx                       solution: TaskFlow.Api + 2 test projects
├── Directory.Build.props, global.json  net10.0, C# 14, nullable, one package-version variable
├── docker-compose.yml, example.env     local SQL Server (Developer edition) + env template
├── src/TaskFlow.Api/                   the API host (see below)
├── tests/TaskFlow.UnitTests/           xUnit – pure rules, file safety, DTO validation
├── tests/TaskFlow.IntegrationTests/    WebApplicationFactory – all 159 routes
├── frontend-api-sdk/                   Vanilla JS API client + examples + contract test (handoff kit for frontend/)
├── scripts/                            add-initial-migration, export-openapi, verify, route_inventory
└── tools/offline-verification/         compile/run harness for machines without NuGet (not part of the product)
```

## Folder responsibilities (`backend/src/TaskFlow.Api`)

| Folder | Contains | Must not contain |
|---|---|---|
| `Program.cs` | Logging, request limits, the five service groups, pipeline, endpoints, DB init | business logic |
| `Common/Authorization` | `PermissionRules`, `AccessService`/`IAccessService`, `CsrfProtectionFilter` | feature services |
| `Common/Controllers` | `ApiControllerBase` | feature endpoints |
| `Common/Exceptions` | `AppException` hierarchy, DB unique-violation classifier | — |
| `Common/Extensions` | `ServiceCollectionExtensions` (Options, Data, Security, Infrastructure, Features, Controllers), `WebApplicationExtensions` (pipeline, endpoints, DB init), concurrency/date helpers | — |
| `Common/Interfaces` | `ICurrentUser`, `IHasRowVersion`, `IHasTimestamps` | — |
| `Common/Middleware` | correlation id, request logging, exception → JSON | — |
| `Common/Options` | strongly typed configuration | secrets |
| `Common/Responses` | `ApiResponse<T>`, `PagedResult<T>`, `PageQuery` | — |
| `Common/Security` | `SecureTokens`, `TextNormalizer` | — |
| `Common/Validation` | `TimeZoneValidator` | — |
| `Data` | `TaskFlowDbContext`, `Configurations/*` (one class per entity), `Seed/`, `Migrations/`, health check, design-time factory | entities (they live in features) |
| `Infrastructure/Identity` | `ApplicationUser` | — |
| `Infrastructure/Email` | `IEmailService` + SMTP / dev sink / disabled, templates, `LinkBuilder` | — |
| `Infrastructure/Storage` | `IFileStorageService`, `LocalFileStorageService`, `FileValidator` | — |
| `Infrastructure/Services` | `CurrentUserService` | — |
| `Features/<Name>` | Controllers, DTOs, Entities, Interfaces, Services, Rules, Mapping (only the folders a feature needs) | another DbContext, shared infrastructure |

## Conventions

- **One type per file.** The file name equals the type name. 265 feature files.
- **Namespace = feature, not folder:** `TaskFlow.Api.Features.Projects` for everything under `Features/Projects/**`.
- **Routes** are attributes on controller actions under the `api/v1` prefix (inherited from `ApiControllerBase`). The restructuring changed no route (verified: identical set of 159 route attributes).
- **Dependencies between features** go through interfaces (`IKanbanService` used by `TaskService`, `IClientAccessService` used by `DeliverableService`, `INotificationDispatcher`/`IActivityLogger` used by many) or by sharing entities through the one DbContext.
- **New feature checklist:** entity in `Features/X/Entities` → `IEntityTypeConfiguration` in `Data/Configurations` → DTOs → `IXService` + `XService` → controller deriving from `ApiControllerBase` → register in `AddTaskFlowFeatures` → unit tests for rules, integration tests for routes → `dotnet ef migrations add`.

## Files per feature

| Feature | Controllers | DTOs | Entities | Interfaces | Services | Rules | Mapping | Total |
|---|---|---|---|---|---|---|---|---|
| Auth | 1 | 11 | – | 1 | 1 | – | – | 14 |
| Calendar | 1 | 6 | 2 | 1 | 1 | – | – | 11 |
| ClientPortal | 1 | 1 | – | 2 | 2 | – | – | 6 |
| Clients | 1 | 14 | 7 | 1 | 1 | – | – | 24 |
| Dashboard | 1 | 2 | – | 1 | 1 | – | – | 5 |
| Deliverables | 1 | 12 | 7 | 1 | 1 | 1 | – | 23 |
| Gantt | 1 | 5 | – | 1 | 1 | 1 | – | 9 |
| Kanban | 1 | 9 | 1 | 1 | 1 | 1 | – | 14 |
| Notifications | 1 | 5 | 2 | 2 | 2 | – | – | 12 |
| Projects | 1 | 11 | 7 | 2 | 3 | 1 | – | 25 |
| Reports | 1 | 14 | – | 1 | 1 | – | – | 17 |
| Search | 1 | 4 | – | 1 | 1 | – | – | 7 |
| Tasks | 2 | 19 | 7 | 2 | 3 | 1 | 3 | 37 |
| TimeTracking | 1 | 12 | 4 | 1 | 1 | 1 | – | 20 |
| Users | 1 | 5 | 2 | 1 | 2 | – | – | 11 |
| Workspaces | 2 | 18 | 6 | 2 | 2 | – | – | 30 |

## Feature contents

```text
Features/Auth/
    Controllers/  AuthController
    DTOs/  AuthUserDto, ChangePasswordRequest, ConfirmEmailChangeRequest, CsrfTokenDto, EmailOnlyRequest, LoginRequest, LoginResultDto, RegisterRequest, ResetPasswordRequest, SessionDto, VerifyEmailRequest
    Interfaces/  IAuthService
    Services/  AuthService
Features/Calendar/
    Controllers/  CalendarController
    DTOs/  CalendarEventDto, CalendarItemDto, CalendarItemSource, CalendarQuery, CreateCalendarEventRequest, UpdateCalendarEventRequest
    Entities/  CalendarEvent, CalendarEventVisibility
    Interfaces/  ICalendarService
    Services/  CalendarService
Features/ClientPortal/
    Controllers/  ClientPortalController
    DTOs/  PortalProjectDetailDto
    Interfaces/  IClientAccessService, IClientPortalService
    Services/  ClientAccessService, ClientPortalService
Features/Clients/
    Controllers/  ClientsController
    DTOs/  AcceptClientInvitationResultDto, ClientContactDto, ClientContactRequest, ClientDetailDto, ClientInvitationDto, ClientInvitationPreviewDto, ClientListQuery, ClientPortalUserDto, ClientProjectAccessDto, ClientSummaryDto, CreateClientRequest, InviteClientUserRequest, PortalProjectDto, UpdateClientRequest
    Entities/  Client, ClientAccessStatus, ClientContact, ClientInvitation, ClientProjectAccess, ClientStatus, ClientUser
    Interfaces/  IClientService
    Services/  ClientService
Features/Dashboard/
    Controllers/  DashboardController
    DTOs/  DashboardCountsDto, DashboardOverviewDto
    Interfaces/  IDashboardService
    Services/  DashboardService
Features/Deliverables/
    Controllers/  DeliverablesController
    DTOs/  ChangeRequestDto, CreateChangeRequestRequest, CreateDeliverableRequest, CreateReviewRequest, DeliverableDetailDto, DeliverableReviewDto, DeliverableSummaryDto, DeliverableVersionDto, DeliverableViewer, PublishDeliverableRequest, UpdateChangeRequestRequest, UpdateDeliverableRequest
    Entities/  ChangeRequest, ChangeRequestStatus, Deliverable, DeliverableReview, DeliverableStatus, DeliverableVersion, ReviewDecision
    Interfaces/  IDeliverableService
    Rules/  DeliverableStateMachine
    Services/  DeliverableService
Features/Gantt/
    Controllers/  GanttController
    DTOs/  AddDependencyRequest, GanttConflictDto, GanttDto, GanttLinkDto, GanttTaskDto
    Interfaces/  IGanttService
    Rules/  DependencyGraph
    Services/  GanttService
Features/Kanban/
    Controllers/  KanbanController
    DTOs/  BoardQuery, CreateColumnRequest, KanbanBoardColumnDto, KanbanBoardDto, KanbanCardDto, KanbanColumnDto, ReorderBoardRequest, ReorderColumnEntry, UpdateColumnRequest
    Entities/  KanbanColumn
    Interfaces/  IKanbanService
    Rules/  KanbanOrdering
    Services/  KanbanService
Features/Notifications/
    Controllers/  NotificationsController
    DTOs/  NotificationDto, NotificationListQuery, NotificationPreferencesDto, UnreadCountDto, UpdateNotificationPreferencesRequest
    Entities/  Notification, NotificationType
    Interfaces/  INotificationDispatcher, INotificationService
    Services/  NotificationDispatcher, NotificationService
Features/Projects/
    Controllers/  ProjectsController
    DTOs/  AddProjectMemberRequest, CreateProjectRequest, ProjectDetailDto, ProjectListQuery, ProjectMemberDto, ProjectOverviewDto, ProjectSummaryDto, ProjectTaskStatsDto, StatusCountDto, UpdateProjectMemberRequest, UpdateProjectRequest
    Entities/  ActivityLog, Priority, Project, ProjectAccessLevel, ProjectMember, ProjectStatus, ProjectVisibility
    Interfaces/  IActivityLogger, IProjectService
    Rules/  ProgressCalculator
    Services/  ActivityLogger, ActivityTypes, ProjectService
Features/Reports/
    Controllers/  ReportsController
    DTOs/  ChartDto, ChartSeriesDto, DashboardReportDto, MemberProductivityDto, ProductivityReportDto, ProjectReportDto, ProjectReportQuery, ProjectReportRowDto, ReportQuery, ReportRangeDto, ReportScope, TimeReportDto, TimeReportQuery, TimeReportRowDto
    Interfaces/  IReportService
    Services/  ReportService
Features/Search/
    Controllers/  SearchController
    DTOs/  SearchHitDto, SearchQuery, SearchResultDto, SearchResultType
    Interfaces/  ISearchService
    Services/  SearchService
Features/Tasks/
    Controllers/  TaskCollaborationController, TasksController
    DTOs/  AddAssigneeRequest, AttachmentDto, ChecklistItemDto, CommentDto, CommentRequest, CreateChecklistItemRequest, CreateTaskRequest, DependencyRefDto, MoveTaskRequest, MyTaskListQuery, ReorderChecklistRequest, TaskActivityDto, TaskDetailDto, TaskListItemDto, TaskListQuery, UpdateChecklistItemRequest, UpdateTaskRequest, UpdateTaskStatusRequest, UserRefDto
    Entities/  TaskAssignee, TaskAttachment, TaskChecklistItem, TaskComment, TaskDependency, TaskItem, TaskItemStatus
    Interfaces/  ITaskCollaborationService, ITaskService
    Mapping/  AssigneeRow, TaskProjections, TaskRow
    Rules/  TaskStatusRules
    Services/  OrderingExtensions, TaskCollaborationService, TaskService
Features/TimeTracking/
    Controllers/  TimeTrackingController
    DTOs/  ActiveTimerDto, CreateTimeEntryRequest, StartTimerRequest, StopTimerResultDto, TimeBucketDto, TimeEntryDto, TimeEntryListQuery, TimerDto, TimesheetDayDto, TimesheetDto, TimesheetQuery, UpdateTimeEntryRequest
    Entities/  TimeEntry, TimeEntrySource, TimerState, TimerStatus
    Interfaces/  ITimeTrackingService
    Rules/  TimerMath
    Services/  TimeTrackingService
Features/Users/
    Controllers/  UsersController
    DTOs/  ChangeEmailRequest, UpdatePreferencesRequest, UpdateProfileRequest, UserPreferencesDto, UserProfileDto
    Entities/  ThemePreference, UserPreference
    Interfaces/  IUserService
    Services/  UserPreferenceStore, UserService
Features/Workspaces/
    Controllers/  InvitationsController, WorkspacesController
    DTOs/  AcceptInvitationResultDto, ActivityDto, CreateInvitationRequest, CreateWorkspaceRequest, InvitationDto, InvitationListQuery, InvitationPreviewDto, MemberListQuery, MyInvitationDto, TransferOwnershipRequest, UpdateMemberRoleRequest, UpdateWorkspaceRequest, WorkspaceCountsDto, WorkspaceDetailDto, WorkspaceListQuery, WorkspaceMemberDto, WorkspaceOverviewDto, WorkspaceSummaryDto
    Entities/  InvitationStatus, Workspace, WorkspaceInvitation, WorkspaceMember, WorkspaceRole, WorkspaceType
    Interfaces/  IInvitationService, IWorkspaceService
    Services/  InvitationService, WorkspaceService
```
