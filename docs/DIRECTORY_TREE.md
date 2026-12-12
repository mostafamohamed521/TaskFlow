# Directory tree

Generated at packaging time (build outputs excluded). 850 files. `frontend/css`, `frontend/pages`, `frontend/public` and `frontend/assets` are shown as counts only.

```text
TaskFlow/
├── .qodo/
│   └── .gitkeep
├── backend/
│   ├── frontend-api-sdk/
│   │   ├── contract-tests/
│   │   │   └── check-sdk-contract.mjs
│   │   ├── integration-examples/
│   │   │   ├── auth.html
│   │   │   ├── clients-deliverables.html
│   │   │   ├── config.example.js
│   │   │   ├── dashboard.html
│   │   │   ├── kanban.html
│   │   │   ├── shared.js
│   │   │   ├── styles.css
│   │   │   ├── time-tracker.html
│   │   │   └── workspace-projects.html
│   │   ├── js/
│   │   │   ├── apiClient.js
│   │   │   ├── authApi.js
│   │   │   ├── calendarApi.js
│   │   │   ├── clientApi.js
│   │   │   ├── clientPortalApi.js
│   │   │   ├── deliverableApi.js
│   │   │   ├── ganttApi.js
│   │   │   ├── index.js
│   │   │   ├── kanbanApi.js
│   │   │   ├── notificationApi.js
│   │   │   ├── projectApi.js
│   │   │   ├── reportApi.js
│   │   │   ├── taskApi.js
│   │   │   ├── timeApi.js
│   │   │   ├── userApi.js
│   │   │   └── workspaceApi.js
│   │   └── README.md
│   ├── scripts/
│   │   ├── add-initial-migration.ps1
│   │   ├── add-initial-migration.sh
│   │   ├── export-openapi.sh
│   │   ├── route_inventory.py
│   │   ├── sync-frontend-sdk.sh
│   │   └── verify.sh
│   ├── src/
│   │   └── TaskFlow.Api/
│   │       ├── Common/
│   │       │   ├── Authorization/
│   │       │   │   ├── AccessService.cs
│   │       │   │   ├── CsrfProtectionFilter.cs
│   │       │   │   └── PermissionRules.cs
│   │       │   ├── Controllers/
│   │       │   │   └── ApiControllerBase.cs
│   │       │   ├── Exceptions/
│   │       │   │   └── AppExceptions.cs
│   │       │   ├── Extensions/
│   │       │   │   ├── ConcurrencyExtensions.cs
│   │       │   │   ├── ServiceCollectionExtensions.cs
│   │       │   │   └── WebApplicationExtensions.cs
│   │       │   ├── Interfaces/
│   │       │   │   └── ICurrentUser.cs
│   │       │   ├── Middleware/
│   │       │   │   └── Middlewares.cs
│   │       │   ├── Options/
│   │       │   │   └── AppOptions.cs
│   │       │   ├── Responses/
│   │       │   │   ├── ApiResponse.cs
│   │       │   │   └── PagedResult.cs
│   │       │   ├── Security/
│   │       │   │   └── SecureTokens.cs
│   │       │   └── Validation/
│   │       │       └── TimeZoneValidator.cs
│   │       ├── Data/
│   │       │   ├── Configurations/
│   │       │   │   ├── ClientDeliverableConfigurations.cs
│   │       │   │   ├── ProjectTaskConfigurations.cs
│   │       │   │   ├── TimeCalendarConfigurations.cs
│   │       │   │   └── UserAndWorkspaceConfigurations.cs
│   │       │   ├── Migrations/
│   │       │   │   └── README.md
│   │       │   ├── Seed/
│   │       │   │   └── DevelopmentSeeder.cs
│   │       │   ├── DatabaseSupport.cs
│   │       │   └── TaskFlowDbContext.cs
│   │       ├── Features/
│   │       │   ├── Auth/
│   │       │   │   ├── Controllers/
│   │       │   │   │   └── AuthController.cs
│   │       │   │   ├── DTOs/
│   │       │   │   │   ├── AuthUserDto.cs
│   │       │   │   │   ├── ChangePasswordRequest.cs
│   │       │   │   │   ├── ConfirmEmailChangeRequest.cs
│   │       │   │   │   ├── CsrfTokenDto.cs
│   │       │   │   │   ├── EmailOnlyRequest.cs
│   │       │   │   │   ├── LoginRequest.cs
│   │       │   │   │   ├── LoginResultDto.cs
│   │       │   │   │   ├── RegisterRequest.cs
│   │       │   │   │   ├── ResetPasswordRequest.cs
│   │       │   │   │   ├── SessionDto.cs
│   │       │   │   │   └── VerifyEmailRequest.cs
│   │       │   │   ├── Interfaces/
│   │       │   │   │   └── IAuthService.cs
│   │       │   │   └── Services/
│   │       │   │       └── AuthService.cs
│   │       │   ├── Calendar/
│   │       │   │   ├── Controllers/
│   │       │   │   │   └── CalendarController.cs
│   │       │   │   ├── DTOs/
│   │       │   │   │   ├── CalendarEventDto.cs
│   │       │   │   │   ├── CalendarItemDto.cs
│   │       │   │   │   ├── CalendarItemSource.cs
│   │       │   │   │   ├── CalendarQuery.cs
│   │       │   │   │   ├── CreateCalendarEventRequest.cs
│   │       │   │   │   └── UpdateCalendarEventRequest.cs
│   │       │   │   ├── Entities/
│   │       │   │   │   ├── CalendarEvent.cs
│   │       │   │   │   └── CalendarEventVisibility.cs
│   │       │   │   ├── Interfaces/
│   │       │   │   │   └── ICalendarService.cs
│   │       │   │   └── Services/
│   │       │   │       └── CalendarService.cs
│   │       │   ├── ClientPortal/
│   │       │   │   ├── Controllers/
│   │       │   │   │   └── ClientPortalController.cs
│   │       │   │   ├── DTOs/
│   │       │   │   │   └── PortalProjectDetailDto.cs
│   │       │   │   ├── Interfaces/
│   │       │   │   │   ├── IClientAccessService.cs
│   │       │   │   │   └── IClientPortalService.cs
│   │       │   │   └── Services/
│   │       │   │       ├── ClientAccessService.cs
│   │       │   │       └── ClientPortalService.cs
│   │       │   ├── Clients/
│   │       │   │   ├── Controllers/
│   │       │   │   │   └── ClientsController.cs
│   │       │   │   ├── DTOs/
│   │       │   │   │   ├── AcceptClientInvitationResultDto.cs
│   │       │   │   │   ├── ClientContactDto.cs
│   │       │   │   │   ├── ClientContactRequest.cs
│   │       │   │   │   ├── ClientDetailDto.cs
│   │       │   │   │   ├── ClientInvitationDto.cs
│   │       │   │   │   ├── ClientInvitationPreviewDto.cs
│   │       │   │   │   ├── ClientListQuery.cs
│   │       │   │   │   ├── ClientPortalUserDto.cs
│   │       │   │   │   ├── ClientProjectAccessDto.cs
│   │       │   │   │   ├── ClientSummaryDto.cs
│   │       │   │   │   ├── CreateClientRequest.cs
│   │       │   │   │   ├── InviteClientUserRequest.cs
│   │       │   │   │   ├── PortalProjectDto.cs
│   │       │   │   │   └── UpdateClientRequest.cs
│   │       │   │   ├── Entities/
│   │       │   │   │   ├── Client.cs
│   │       │   │   │   ├── ClientAccessStatus.cs
│   │       │   │   │   ├── ClientContact.cs
│   │       │   │   │   ├── ClientInvitation.cs
│   │       │   │   │   ├── ClientProjectAccess.cs
│   │       │   │   │   ├── ClientStatus.cs
│   │       │   │   │   └── ClientUser.cs
│   │       │   │   ├── Interfaces/
│   │       │   │   │   └── IClientService.cs
│   │       │   │   └── Services/
│   │       │   │       └── ClientService.cs
│   │       │   ├── Dashboard/
│   │       │   │   ├── Controllers/
│   │       │   │   │   └── DashboardController.cs
│   │       │   │   ├── DTOs/
│   │       │   │   │   ├── DashboardCountsDto.cs
│   │       │   │   │   └── DashboardOverviewDto.cs
│   │       │   │   ├── Interfaces/
│   │       │   │   │   └── IDashboardService.cs
│   │       │   │   └── Services/
│   │       │   │       └── DashboardService.cs
│   │       │   ├── Deliverables/
│   │       │   │   ├── Controllers/
│   │       │   │   │   └── DeliverablesController.cs
│   │       │   │   ├── DTOs/
│   │       │   │   │   ├── ChangeRequestDto.cs
│   │       │   │   │   ├── CreateChangeRequestRequest.cs
│   │       │   │   │   ├── CreateDeliverableRequest.cs
│   │       │   │   │   ├── CreateReviewRequest.cs
│   │       │   │   │   ├── DeliverableDetailDto.cs
│   │       │   │   │   ├── DeliverableReviewDto.cs
│   │       │   │   │   ├── DeliverableSummaryDto.cs
│   │       │   │   │   ├── DeliverableVersionDto.cs
│   │       │   │   │   ├── DeliverableViewer.cs
│   │       │   │   │   ├── PublishDeliverableRequest.cs
│   │       │   │   │   ├── UpdateChangeRequestRequest.cs
│   │       │   │   │   └── UpdateDeliverableRequest.cs
│   │       │   │   ├── Entities/
│   │       │   │   │   ├── ChangeRequest.cs
│   │       │   │   │   ├── ChangeRequestStatus.cs
│   │       │   │   │   ├── Deliverable.cs
│   │       │   │   │   ├── DeliverableReview.cs
│   │       │   │   │   ├── DeliverableStatus.cs
│   │       │   │   │   ├── DeliverableVersion.cs
│   │       │   │   │   └── ReviewDecision.cs
│   │       │   │   ├── Interfaces/
│   │       │   │   │   └── IDeliverableService.cs
│   │       │   │   ├── Rules/
│   │       │   │   │   └── DeliverableStateMachine.cs
│   │       │   │   └── Services/
│   │       │   │       └── DeliverableService.cs
│   │       │   ├── Gantt/
│   │       │   │   ├── Controllers/
│   │       │   │   │   └── GanttController.cs
│   │       │   │   ├── DTOs/
│   │       │   │   │   ├── AddDependencyRequest.cs
│   │       │   │   │   ├── GanttConflictDto.cs
│   │       │   │   │   ├── GanttDto.cs
│   │       │   │   │   ├── GanttLinkDto.cs
│   │       │   │   │   └── GanttTaskDto.cs
│   │       │   │   ├── Interfaces/
│   │       │   │   │   └── IGanttService.cs
│   │       │   │   ├── Rules/
│   │       │   │   │   └── DependencyGraph.cs
│   │       │   │   └── Services/
│   │       │   │       └── GanttService.cs
│   │       │   ├── Kanban/
│   │       │   │   ├── Controllers/
│   │       │   │   │   └── KanbanController.cs
│   │       │   │   ├── DTOs/
│   │       │   │   │   ├── BoardQuery.cs
│   │       │   │   │   ├── CreateColumnRequest.cs
│   │       │   │   │   ├── KanbanBoardColumnDto.cs
│   │       │   │   │   ├── KanbanBoardDto.cs
│   │       │   │   │   ├── KanbanCardDto.cs
│   │       │   │   │   ├── KanbanColumnDto.cs
│   │       │   │   │   ├── ReorderBoardRequest.cs
│   │       │   │   │   ├── ReorderColumnEntry.cs
│   │       │   │   │   └── UpdateColumnRequest.cs
│   │       │   │   ├── Entities/
│   │       │   │   │   └── KanbanColumn.cs
│   │       │   │   ├── Interfaces/
│   │       │   │   │   └── IKanbanService.cs
│   │       │   │   ├── Rules/
│   │       │   │   │   └── KanbanOrdering.cs
│   │       │   │   └── Services/
│   │       │   │       └── KanbanService.cs
│   │       │   ├── Notifications/
│   │       │   │   ├── Controllers/
│   │       │   │   │   └── NotificationsController.cs
│   │       │   │   ├── DTOs/
│   │       │   │   │   ├── NotificationDto.cs
│   │       │   │   │   ├── NotificationListQuery.cs
│   │       │   │   │   ├── NotificationPreferencesDto.cs
│   │       │   │   │   ├── UnreadCountDto.cs
│   │       │   │   │   └── UpdateNotificationPreferencesRequest.cs
│   │       │   │   ├── Entities/
│   │       │   │   │   ├── Notification.cs
│   │       │   │   │   └── NotificationType.cs
│   │       │   │   ├── Interfaces/
│   │       │   │   │   ├── INotificationDispatcher.cs
│   │       │   │   │   └── INotificationService.cs
│   │       │   │   └── Services/
│   │       │   │       ├── NotificationDispatcher.cs
│   │       │   │       └── NotificationService.cs
│   │       │   ├── Projects/
│   │       │   │   ├── Controllers/
│   │       │   │   │   └── ProjectsController.cs
│   │       │   │   ├── DTOs/
│   │       │   │   │   ├── AddProjectMemberRequest.cs
│   │       │   │   │   ├── CreateProjectRequest.cs
│   │       │   │   │   ├── ProjectDetailDto.cs
│   │       │   │   │   ├── ProjectListQuery.cs
│   │       │   │   │   ├── ProjectMemberDto.cs
│   │       │   │   │   ├── ProjectOverviewDto.cs
│   │       │   │   │   ├── ProjectSummaryDto.cs
│   │       │   │   │   ├── ProjectTaskStatsDto.cs
│   │       │   │   │   ├── StatusCountDto.cs
│   │       │   │   │   ├── UpdateProjectMemberRequest.cs
│   │       │   │   │   └── UpdateProjectRequest.cs
│   │       │   │   ├── Entities/
│   │       │   │   │   ├── ActivityLog.cs
│   │       │   │   │   ├── Priority.cs
│   │       │   │   │   ├── Project.cs
│   │       │   │   │   ├── ProjectAccessLevel.cs
│   │       │   │   │   ├── ProjectMember.cs
│   │       │   │   │   ├── ProjectStatus.cs
│   │       │   │   │   └── ProjectVisibility.cs
│   │       │   │   ├── Interfaces/
│   │       │   │   │   ├── IActivityLogger.cs
│   │       │   │   │   └── IProjectService.cs
│   │       │   │   ├── Rules/
│   │       │   │   │   └── ProgressCalculator.cs
│   │       │   │   └── Services/
│   │       │   │       ├── ActivityLogger.cs
│   │       │   │       ├── ActivityTypes.cs
│   │       │   │       └── ProjectService.cs
│   │       │   ├── Reports/
│   │       │   │   ├── Controllers/
│   │       │   │   │   └── ReportsController.cs
│   │       │   │   ├── DTOs/
│   │       │   │   │   ├── ChartDto.cs
│   │       │   │   │   ├── ChartSeriesDto.cs
│   │       │   │   │   ├── DashboardReportDto.cs
│   │       │   │   │   ├── MemberProductivityDto.cs
│   │       │   │   │   ├── ProductivityReportDto.cs
│   │       │   │   │   ├── ProjectReportDto.cs
│   │       │   │   │   ├── ProjectReportQuery.cs
│   │       │   │   │   ├── ProjectReportRowDto.cs
│   │       │   │   │   ├── ReportQuery.cs
│   │       │   │   │   ├── ReportRangeDto.cs
│   │       │   │   │   ├── ReportScope.cs
│   │       │   │   │   ├── TimeReportDto.cs
│   │       │   │   │   ├── TimeReportQuery.cs
│   │       │   │   │   └── TimeReportRowDto.cs
│   │       │   │   ├── Interfaces/
│   │       │   │   │   └── IReportService.cs
│   │       │   │   └── Services/
│   │       │   │       └── ReportService.cs
│   │       │   ├── Search/
│   │       │   │   ├── Controllers/
│   │       │   │   │   └── SearchController.cs
│   │       │   │   ├── DTOs/
│   │       │   │   │   ├── SearchHitDto.cs
│   │       │   │   │   ├── SearchQuery.cs
│   │       │   │   │   ├── SearchResultDto.cs
│   │       │   │   │   └── SearchResultType.cs
│   │       │   │   ├── Interfaces/
│   │       │   │   │   └── ISearchService.cs
│   │       │   │   └── Services/
│   │       │   │       └── SearchService.cs
│   │       │   ├── Tasks/
│   │       │   │   ├── Controllers/
│   │       │   │   │   ├── TaskCollaborationController.cs
│   │       │   │   │   └── TasksController.cs
│   │       │   │   ├── DTOs/
│   │       │   │   │   ├── AddAssigneeRequest.cs
│   │       │   │   │   ├── AttachmentDto.cs
│   │       │   │   │   ├── ChecklistItemDto.cs
│   │       │   │   │   ├── CommentDto.cs
│   │       │   │   │   ├── CommentRequest.cs
│   │       │   │   │   ├── CreateChecklistItemRequest.cs
│   │       │   │   │   ├── CreateTaskRequest.cs
│   │       │   │   │   ├── DependencyRefDto.cs
│   │       │   │   │   ├── MoveTaskRequest.cs
│   │       │   │   │   ├── MyTaskListQuery.cs
│   │       │   │   │   ├── ReorderChecklistRequest.cs
│   │       │   │   │   ├── TaskActivityDto.cs
│   │       │   │   │   ├── TaskDetailDto.cs
│   │       │   │   │   ├── TaskListItemDto.cs
│   │       │   │   │   ├── TaskListQuery.cs
│   │       │   │   │   ├── UpdateChecklistItemRequest.cs
│   │       │   │   │   ├── UpdateTaskRequest.cs
│   │       │   │   │   ├── UpdateTaskStatusRequest.cs
│   │       │   │   │   └── UserRefDto.cs
│   │       │   │   ├── Entities/
│   │       │   │   │   ├── TaskAssignee.cs
│   │       │   │   │   ├── TaskAttachment.cs
│   │       │   │   │   ├── TaskChecklistItem.cs
│   │       │   │   │   ├── TaskComment.cs
│   │       │   │   │   ├── TaskDependency.cs
│   │       │   │   │   ├── TaskItem.cs
│   │       │   │   │   └── TaskItemStatus.cs
│   │       │   │   ├── Interfaces/
│   │       │   │   │   ├── ITaskCollaborationService.cs
│   │       │   │   │   └── ITaskService.cs
│   │       │   │   ├── Mapping/
│   │       │   │   │   ├── AssigneeRow.cs
│   │       │   │   │   ├── TaskProjections.cs
│   │       │   │   │   └── TaskRow.cs
│   │       │   │   ├── Rules/
│   │       │   │   │   └── TaskStatusRules.cs
│   │       │   │   └── Services/
│   │       │   │       ├── OrderingExtensions.cs
│   │       │   │       ├── TaskCollaborationService.cs
│   │       │   │       └── TaskService.cs
│   │       │   ├── TimeTracking/
│   │       │   │   ├── Controllers/
│   │       │   │   │   └── TimeTrackingController.cs
│   │       │   │   ├── DTOs/
│   │       │   │   │   ├── ActiveTimerDto.cs
│   │       │   │   │   ├── CreateTimeEntryRequest.cs
│   │       │   │   │   ├── StartTimerRequest.cs
│   │       │   │   │   ├── StopTimerResultDto.cs
│   │       │   │   │   ├── TimeBucketDto.cs
│   │       │   │   │   ├── TimeEntryDto.cs
│   │       │   │   │   ├── TimeEntryListQuery.cs
│   │       │   │   │   ├── TimerDto.cs
│   │       │   │   │   ├── TimesheetDayDto.cs
│   │       │   │   │   ├── TimesheetDto.cs
│   │       │   │   │   ├── TimesheetQuery.cs
│   │       │   │   │   └── UpdateTimeEntryRequest.cs
│   │       │   │   ├── Entities/
│   │       │   │   │   ├── TimeEntry.cs
│   │       │   │   │   ├── TimeEntrySource.cs
│   │       │   │   │   ├── TimerState.cs
│   │       │   │   │   └── TimerStatus.cs
│   │       │   │   ├── Interfaces/
│   │       │   │   │   └── ITimeTrackingService.cs
│   │       │   │   ├── Rules/
│   │       │   │   │   └── TimerMath.cs
│   │       │   │   └── Services/
│   │       │   │       └── TimeTrackingService.cs
│   │       │   ├── Users/
│   │       │   │   ├── Controllers/
│   │       │   │   │   └── UsersController.cs
│   │       │   │   ├── DTOs/
│   │       │   │   │   ├── ChangeEmailRequest.cs
│   │       │   │   │   ├── UpdatePreferencesRequest.cs
│   │       │   │   │   ├── UpdateProfileRequest.cs
│   │       │   │   │   ├── UserPreferencesDto.cs
│   │       │   │   │   └── UserProfileDto.cs
│   │       │   │   ├── Entities/
│   │       │   │   │   ├── ThemePreference.cs
│   │       │   │   │   └── UserPreference.cs
│   │       │   │   ├── Interfaces/
│   │       │   │   │   └── IUserService.cs
│   │       │   │   └── Services/
│   │       │   │       ├── UserPreferenceStore.cs
│   │       │   │       └── UserService.cs
│   │       │   └── Workspaces/
│   │       │       ├── Controllers/
│   │       │       │   ├── InvitationsController.cs
│   │       │       │   └── WorkspacesController.cs
│   │       │       ├── DTOs/
│   │       │       │   ├── AcceptInvitationResultDto.cs
│   │       │       │   ├── ActivityDto.cs
│   │       │       │   ├── CreateInvitationRequest.cs
│   │       │       │   ├── CreateWorkspaceRequest.cs
│   │       │       │   ├── InvitationDto.cs
│   │       │       │   ├── InvitationListQuery.cs
│   │       │       │   ├── InvitationPreviewDto.cs
│   │       │       │   ├── MemberListQuery.cs
│   │       │       │   ├── MyInvitationDto.cs
│   │       │       │   ├── TransferOwnershipRequest.cs
│   │       │       │   ├── UpdateMemberRoleRequest.cs
│   │       │       │   ├── UpdateWorkspaceRequest.cs
│   │       │       │   ├── WorkspaceCountsDto.cs
│   │       │       │   ├── WorkspaceDetailDto.cs
│   │       │       │   ├── WorkspaceListQuery.cs
│   │       │       │   ├── WorkspaceMemberDto.cs
│   │       │       │   ├── WorkspaceOverviewDto.cs
│   │       │       │   └── WorkspaceSummaryDto.cs
│   │       │       ├── Entities/
│   │       │       │   ├── InvitationStatus.cs
│   │       │       │   ├── Workspace.cs
│   │       │       │   ├── WorkspaceInvitation.cs
│   │       │       │   ├── WorkspaceMember.cs
│   │       │       │   ├── WorkspaceRole.cs
│   │       │       │   └── WorkspaceType.cs
│   │       │       ├── Interfaces/
│   │       │       │   ├── IInvitationService.cs
│   │       │       │   └── IWorkspaceService.cs
│   │       │       └── Services/
│   │       │           ├── InvitationService.cs
│   │       │           └── WorkspaceService.cs
│   │       ├── Infrastructure/
│   │       │   ├── Email/
│   │       │   │   └── EmailServices.cs
│   │       │   ├── Identity/
│   │       │   │   └── ApplicationUser.cs
│   │       │   ├── Services/
│   │       │   │   └── CurrentUserService.cs
│   │       │   └── Storage/
│   │       │       └── FileStorage.cs
│   │       ├── Properties/
│   │       │   └── launchSettings.json
│   │       ├── appsettings.Development.json
│   │       ├── appsettings.json
│   │       ├── Program.cs
│   │       ├── TaskFlow.Api.csproj
│   │       └── TaskFlow.Api.http
│   ├── tests/
│   │   ├── TaskFlow.IntegrationTests/
│   │   │   ├── Infrastructure/
│   │   │   │   ├── ApiClient.cs
│   │   │   │   └── TaskFlowApiFactory.cs
│   │   │   ├── AuthTests.cs
│   │   │   ├── ClientPortalTests.cs
│   │   │   ├── ProjectTaskTests.cs
│   │   │   ├── SecondaryEndpointTests.cs
│   │   │   ├── TaskFlow.IntegrationTests.csproj
│   │   │   ├── TimeAndReportTests.cs
│   │   │   ├── WorkspaceTests.cs
│   │   │   └── xunit.runner.json
│   │   └── TaskFlow.UnitTests/
│   │       ├── DomainRulesTests.cs
│   │       ├── InfrastructureTests.cs
│   │       ├── PermissionRulesTests.cs
│   │       └── TaskFlow.UnitTests.csproj
│   ├── tools/
│   │   └── offline-verification/
│   │       ├── api/
│   │       │   ├── Stubs/
│   │       │   │   └── EfCoreStubs.cs
│   │       │   └── api.csproj
│   │       ├── integration-tests/
│   │       │   └── integration-tests.csproj
│   │       ├── test-stubs/
│   │       │   └── TestStubs.cs
│   │       ├── unit-runner/
│   │       │   ├── MiniXunit.cs
│   │       │   ├── Runner.cs
│   │       │   └── unit-runner.csproj
│   │       ├── unit-tests/
│   │       │   └── unit-tests.csproj
│   │       ├── README.md
│   │       └── run.sh
│   ├── Directory.Build.props
│   ├── docker-compose.yml
│   ├── example.env
│   ├── global.json
│   └── TaskFlow.slnx
├── docs/
│   ├── api/
│   │   ├── API_ENDPOINTS.md
│   │   └── PERMISSION_MATRIX.md
│   ├── architecture/
│   │   ├── ARCHITECTURE.md
│   │   ├── BACKEND_STRUCTURE.md
│   │   └── SECURITY.md
│   ├── database/
│   │   └── DATABASE_SCHEMA.md
│   ├── deployment/
│   │   ├── DEPLOYMENT.md
│   │   ├── LOCAL_SETUP.md
│   │   └── RUN_FULL_PROJECT.md
│   ├── frontend-integration/
│   │   ├── FRONTEND_API_MAPPING.md
│   │   ├── FRONTEND_INTEGRATION_GUIDE.md
│   │   └── FRONTEND_PAGE_STATUS.md
│   ├── testing/
│   │   ├── FEATURE_MATRIX.md
│   │   ├── TEST_RESULTS.md
│   │   ├── TEST_RESULTS_INITIAL_BUILD.md
│   │   └── TESTING_GUIDE.md
│   ├── DIRECTORY_TREE.md
│   ├── KNOWN_GAPS.md
│   ├── README.md
│   └── RESTRUCTURING_REPORT.md
├── frontend/
│   ├── .qodo/
│   │   ├── agents/
│   │   └── workflows/
│   ├── assets/  (7 files, not expanded)
│   ├── components/
│   │   ├── app/
│   │   │   ├── app-shell.js
│   │   │   ├── svg-icon.js
│   │   │   └── toast.js
│   │   └── tasks/
│   │       └── task-status-badge.js
│   ├── css/  (112 files, not expanded)
│   ├── js/
│   │   ├── api/
│   │   │   ├── sdk/
│   │   │   │   ├── apiClient.js
│   │   │   │   ├── authApi.js
│   │   │   │   ├── calendarApi.js
│   │   │   │   ├── clientApi.js
│   │   │   │   ├── clientPortalApi.js
│   │   │   │   ├── deliverableApi.js
│   │   │   │   ├── ganttApi.js
│   │   │   │   ├── index.js
│   │   │   │   ├── kanbanApi.js
│   │   │   │   ├── notificationApi.js
│   │   │   │   ├── projectApi.js
│   │   │   │   ├── reportApi.js
│   │   │   │   ├── taskApi.js
│   │   │   │   ├── timeApi.js
│   │   │   │   ├── userApi.js
│   │   │   │   └── workspaceApi.js
│   │   │   └── client.js
│   │   ├── components/
│   │   │   ├── ahmed-modals.js
│   │   │   ├── ahmed-ui.js
│   │   │   ├── app-sidebar.js
│   │   │   ├── app-topbar.js
│   │   │   ├── contact-form.js
│   │   │   ├── faq.js
│   │   │   ├── tabs.js
│   │   │   ├── theme.js
│   │   │   └── workspace-switcher.js
│   │   ├── core/
│   │   │   ├── app-shell.js
│   │   │   ├── modal-manager.js
│   │   │   ├── navigation.js
│   │   │   ├── page-transition.js
│   │   │   ├── paths.js
│   │   │   ├── scroll.js
│   │   │   ├── storage.js
│   │   │   ├── theme-init.js
│   │   │   └── workspace-context.js
│   │   ├── data/
│   │   │   ├── api-config.js
│   │   │   ├── site-config.js
│   │   │   └── time-entries.js
│   │   ├── modules/
│   │   │   ├── calendar/
│   │   │   │   └── calendar-model.js
│   │   │   ├── dates/
│   │   │   │   └── date-utils.js
│   │   │   ├── dependencies/
│   │   │   │   ├── dependency-graph.js
│   │   │   │   └── dependency-validation.js
│   │   │   ├── milestones/
│   │   │   │   ├── milestone-metrics.js
│   │   │   │   ├── milestone-model.js
│   │   │   │   └── milestone-validation.js
│   │   │   ├── reports/
│   │   │   │   ├── entry-workload-metrics.js
│   │   │   │   ├── metrics.js
│   │   │   │   └── project-progress-metrics.js
│   │   │   ├── time-tracking/
│   │   │   │   ├── demo-timer-store.js
│   │   │   │   ├── duration-utils.js
│   │   │   │   ├── entries-csv.js
│   │   │   │   ├── entry-metrics.js
│   │   │   │   ├── entry-validation.js
│   │   │   │   ├── time-context.js
│   │   │   │   ├── time-tracking-dashboard.js
│   │   │   │   ├── timer-service.js
│   │   │   │   ├── timesheet-csv.js
│   │   │   │   └── timesheet-metrics.js
│   │   │   ├── ui/
│   │   │   │   └── toast.js
│   │   │   ├── char-counter.js
│   │   │   ├── form-state.js
│   │   │   ├── form-validation.js
│   │   │   ├── invitation-view.js
│   │   │   ├── modal-manager.js
│   │   │   ├── password-strength.js
│   │   │   ├── password-utils.js
│   │   │   ├── password-visibility.js
│   │   │   ├── settings-state.js
│   │   │   ├── task-store.js
│   │   │   ├── task-validation.js
│   │   │   ├── theme.js
│   │   │   ├── time-zones.js
│   │   │   └── toast-manager.js
│   │   ├── pages/
│   │   │   ├── app/
│   │   │   │   ├── projects/
│   │   │   │   │   ├── archived.js
│   │   │   │   │   ├── create.js
│   │   │   │   │   ├── index.js
│   │   │   │   │   ├── member-dialogs.js
│   │   │   │   │   ├── members.js
│   │   │   │   │   ├── overview.js
│   │   │   │   │   ├── project-data.js
│   │   │   │   │   └── settings.js
│   │   │   │   ├── workspaces/
│   │   │   │   │   ├── create.js
│   │   │   │   │   ├── index.js
│   │   │   │   │   ├── invitations.js
│   │   │   │   │   ├── members.js
│   │   │   │   │   ├── overview.js
│   │   │   │   │   └── settings.js
│   │   │   │   ├── ahmed-shell.js
│   │   │   │   ├── home.js
│   │   │   │   ├── modules.js
│   │   │   │   └── overview.js
│   │   │   ├── auth/
│   │   │   │   ├── access-denied.js
│   │   │   │   ├── client-invitation.js
│   │   │   │   ├── confirm-email-change.js
│   │   │   │   ├── email-verified.js
│   │   │   │   ├── forgot-password.js
│   │   │   │   ├── login.js
│   │   │   │   ├── register.js
│   │   │   │   ├── reset-password.js
│   │   │   │   ├── team-invitation.js
│   │   │   │   └── verify-email.js
│   │   │   ├── calendar/
│   │   │   │   └── calendar.js
│   │   │   ├── clients/
│   │   │   │   ├── add-client.js
│   │   │   │   ├── client-details.js
│   │   │   │   ├── client-pages-common.js
│   │   │   │   ├── clients-list.js
│   │   │   │   ├── edit-client.js
│   │   │   │   ├── invite-client.js
│   │   │   │   ├── workflow-data.js
│   │   │   │   └── workflow.js
│   │   │   ├── kanban/
│   │   │   │   ├── board.js
│   │   │   │   └── settings.js
│   │   │   ├── onboarding/
│   │   │   │   ├── choose-workspace-type.js
│   │   │   │   ├── complete-profile.js
│   │   │   │   ├── complete.js
│   │   │   │   ├── create-workspace.js
│   │   │   │   ├── invite-team.js
│   │   │   │   ├── onboarding-state.js
│   │   │   │   └── preferences.js
│   │   │   ├── reports/
│   │   │   │   ├── productivity-report.js
│   │   │   │   ├── project-progress-report.js
│   │   │   │   ├── reports-overview.js
│   │   │   │   ├── team-workload-report.js
│   │   │   │   └── time-tracking-report.js
│   │   │   ├── scheduling/
│   │   │   │   ├── milestones-render.js
│   │   │   │   ├── milestones.js
│   │   │   │   ├── task-dependencies-render.js
│   │   │   │   └── task-dependencies.js
│   │   │   ├── settings/
│   │   │   │   ├── account.js
│   │   │   │   ├── data-privacy.js
│   │   │   │   ├── notifications.js
│   │   │   │   ├── preferences.js
│   │   │   │   ├── profile.js
│   │   │   │   ├── security.js
│   │   │   │   ├── settings-form.js
│   │   │   │   └── settings-shell.js
│   │   │   ├── tasks/
│   │   │   │   ├── activity.js
│   │   │   │   ├── archived.js
│   │   │   │   ├── attachments.js
│   │   │   │   ├── checklists.js
│   │   │   │   ├── comments.js
│   │   │   │   ├── create.js
│   │   │   │   ├── details.js
│   │   │   │   ├── edit.js
│   │   │   │   ├── index.js
│   │   │   │   ├── my-tasks.js
│   │   │   │   └── templates.js
│   │   │   └── time-tracking/
│   │   │       ├── active-timer.js
│   │   │       ├── manual-time-entry.js
│   │   │       ├── time-entries-view.js
│   │   │       ├── time-entries.js
│   │   │       ├── time-tracking-dashboard.js
│   │   │       ├── timer-service.js
│   │   │       ├── timesheets-view.js
│   │   │       └── timesheets.js
│   │   ├── services/
│   │   │   ├── api/
│   │   │   │   ├── api-auth-service.js
│   │   │   │   ├── api-invitation-service.js
│   │   │   │   ├── api-preferences-service.js
│   │   │   │   ├── api-profile-service.js
│   │   │   │   ├── api-security-service.js
│   │   │   │   ├── api-settings-sync.js
│   │   │   │   ├── api-workspace-service.js
│   │   │   │   └── mappers.js
│   │   │   ├── mock/
│   │   │   │   ├── ahmed-store.js
│   │   │   │   ├── calendar-events.js
│   │   │   │   ├── dependencies.js
│   │   │   │   ├── gantt.js
│   │   │   │   ├── milestones.js
│   │   │   │   ├── mock-auth-service.js
│   │   │   │   ├── mock-dashboard-service.js
│   │   │   │   ├── mock-invitation-service.js
│   │   │   │   ├── mock-planning-seed.js
│   │   │   │   ├── mock-planning-service.js
│   │   │   │   ├── mock-preferences-service.js
│   │   │   │   ├── mock-profile-service.js
│   │   │   │   ├── mock-security-service.js
│   │   │   │   ├── mock-task-service.js
│   │   │   │   ├── mock-time-entries-demo.js
│   │   │   │   ├── mock-time-entries-service.js
│   │   │   │   ├── mock-workspace-data-service.js
│   │   │   │   ├── mock-workspace-service.js
│   │   │   │   ├── reference-demo.js
│   │   │   │   ├── report-scenarios.js
│   │   │   │   ├── tasks.js
│   │   │   │   ├── time-entries.js
│   │   │   │   └── workspace-projects.js
│   │   │   ├── auth-service.js
│   │   │   ├── invitation-service.js
│   │   │   ├── preferences-service.js
│   │   │   ├── profile-service.js
│   │   │   ├── security-service.js
│   │   │   └── workspace-service.js
│   │   └── shell/
│   │       ├── account-context.js
│   │       ├── menus.js
│   │       ├── notifications.js
│   │       ├── sample-data-banner.js
│   │       ├── search.js
│   │       ├── sidebar.js
│   │       └── theme-toggle.js
│   ├── pages/  (101 files, not expanded)
│   ├── public/  (32 files, not expanded)
│   ├── tests/
│   │   ├── browser_check.py
│   │   ├── check-imports.mjs
│   │   ├── check-links.mjs
│   │   ├── check-sdk-sync.mjs
│   │   ├── fake-api.mjs
│   │   ├── run-adapter-tests.mjs
│   │   ├── run-all.sh
│   │   ├── run-demo-mode-test.mjs
│   │   └── shims.mjs
│   ├── index.html
│   └── README.md
├── UI/
│   └── .gitkeep
├── .gitignore
└── README.md
```
