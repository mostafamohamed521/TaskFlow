# Entity-relationship model

All primary keys are `uniqueidentifier` (GUID; new rows use `Guid.CreateVersion7()` for index locality) except the
composite keys noted below. Identity tables (`AspNetUsers`, `AspNetRoles`, `AspNetUserRoles`, `AspNetUserClaims`,
`AspNetUserLogins`, `AspNetUserTokens`, `AspNetRoleClaims`) use the standard Identity schema with `Guid` keys.

**Delete behaviour:** every foreign key between domain tables is `RESTRICT`/`NO ACTION`. This is applied centrally in
`TaskFlowDbContext.OnModelCreating`. Tenants, projects and deliverables are archived; tasks and comments are
soft-deleted. Leaf rows (members, assignees, checklist items, attachments, dependencies, contacts, events, time entries)
are removed explicitly by the services. This avoids SQL Server multiple-cascade-path errors and accidental data loss.

```mermaid
erDiagram
    AspNetUsers ||--o| UserPreferences : "has"
    AspNetUsers ||--o{ WorkspaceMembers : "member of"
    AspNetUsers ||--o{ Workspaces : "owns (OwnerId)"
    Workspaces ||--o{ WorkspaceMembers : "has"
    Workspaces ||--o{ WorkspaceInvitations : "issues"
    Workspaces ||--o{ Projects : "contains"
    Workspaces ||--o{ Clients : "has"
    Workspaces ||--o{ CalendarEvents : "has"
    Workspaces ||--o{ ActivityLogs : "logs"
    Projects ||--o{ ProjectMembers : "grants"
    AspNetUsers ||--o{ ProjectMembers : "is"
    Projects ||--o{ KanbanColumns : "board"
    Projects ||--o{ Tasks : "contains"
    KanbanColumns ||--o{ Tasks : "places"
    Tasks ||--o{ TaskAssignees : "assigned"
    AspNetUsers ||--o{ TaskAssignees : "works on"
    Tasks ||--o{ TaskChecklistItems : "checklist"
    Tasks ||--o{ TaskComments : "comments"
    Tasks ||--o{ TaskAttachments : "files"
    Tasks ||--o{ TaskDependencies : "depends (TaskId)"
    Tasks ||--o{ TaskDependencies : "prerequisite (DependsOnTaskId)"
    Projects ||--o{ TimeEntries : "time"
    Tasks |o--o{ TimeEntries : "optional task"
    AspNetUsers ||--o{ TimeEntries : "logs"
    AspNetUsers ||--o| TimerStates : "active timer (PK=UserId)"
    Projects ||--o{ TimerStates : "on"
    Projects |o--o{ CalendarEvents : "optional"
    Clients ||--o{ ClientContacts : "contacts"
    Clients ||--o{ ClientUsers : "portal users"
    AspNetUsers ||--o{ ClientUsers : "is"
    Clients ||--o{ ClientInvitations : "invites"
    Clients ||--o{ ClientProjectAccesses : "granted (ClientId,WorkspaceId)"
    Projects ||--o{ ClientProjectAccesses : "shared (ProjectId,WorkspaceId)"
    Projects ||--o{ Deliverables : "delivers"
    Deliverables ||--o{ DeliverableVersions : "versions"
    Deliverables |o--o| DeliverableVersions : "PublishedVersionId"
    Deliverables ||--o{ DeliverableReviews : "reviews"
    DeliverableVersions ||--o{ DeliverableReviews : "reviewed version"
    Deliverables ||--o{ ChangeRequests : "change requests"
    AspNetUsers ||--o{ Notifications : "receives"

    Workspaces {
        guid Id PK
        guid OwnerId FK
        nvarchar100 Name
        nvarchar120 Slug UK
        nvarchar32 Type
        nvarchar64 TimeZone
        nchar3 Currency
        bit IsArchived
        rowversion RowVersion
    }
    WorkspaceMembers {
        guid Id PK
        guid WorkspaceId FK
        guid UserId FK
        nvarchar32 Role
        datetime2 JoinedAt
    }
    WorkspaceInvitations {
        guid Id PK
        guid WorkspaceId FK
        nvarchar256 EmailNormalized
        nvarchar32 Role
        nchar64 TokenHash UK
        datetime2 ExpiresAt
        int Status
    }
    Projects {
        guid Id PK
        guid WorkspaceId FK
        nvarchar200 Name
        nvarchar32 Status
        nvarchar32 Priority
        nvarchar32 Visibility
        date StartDate
        date DueDate
        decimal18_2 BudgetAmount
        bit IsArchived
        rowversion RowVersion
    }
    ProjectMembers {
        guid ProjectId PK
        guid UserId PK
        nvarchar32 AccessLevel
    }
    KanbanColumns {
        guid Id PK
        guid ProjectId FK
        nvarchar60 Name
        int Position
        bit IsDefault
        nvarchar32 MappedStatus
    }
    Tasks {
        guid Id PK
        guid ProjectId FK
        guid ColumnId FK
        nvarchar200 Title
        nvarchar32 Status
        nvarchar32 Priority
        date StartDate
        date DueDate
        int Position
        bit IsArchived
        datetime2 CompletedAt
        datetime2 DeletedAt
        rowversion RowVersion
    }
    TaskAssignees {
        guid TaskId PK
        guid UserId PK
    }
    TaskChecklistItems {
        guid Id PK
        guid TaskId FK
        nvarchar300 Title
        bit IsCompleted
        int Position
    }
    TaskComments {
        guid Id PK
        guid TaskId FK
        guid AuthorId FK
        nvarchar5000 Body
        datetime2 DeletedAt
    }
    TaskAttachments {
        guid Id PK
        guid TaskId FK
        nvarchar300 StorageKey UK
        nvarchar255 OriginalName
        bigint Size
    }
    TaskDependencies {
        guid TaskId PK
        guid DependsOnTaskId PK
    }
    TimeEntries {
        guid Id PK
        guid UserId FK
        guid ProjectId FK
        guid TaskId FK
        datetime2 StartedAt
        datetime2 EndedAt
        bigint DurationSeconds
        bit IsBillable
    }
    TimerStates {
        guid UserId PK
        guid ProjectId FK
        guid TaskId FK
        nvarchar32 Status
        datetime2 RunningSince
        bigint AccumulatedSeconds
        rowversion RowVersion
    }
    CalendarEvents {
        guid Id PK
        guid WorkspaceId FK
        guid ProjectId FK
        datetime2 StartAt
        datetime2 EndAt
        nvarchar32 Visibility
    }
    Clients {
        guid Id PK
        guid WorkspaceId FK
        nvarchar200 DisplayName
        nvarchar32 Status
    }
    ClientUsers {
        guid ClientId PK
        guid UserId PK
    }
    ClientProjectAccesses {
        guid Id PK
        guid WorkspaceId FK
        guid ClientId FK
        guid ProjectId FK
        int Status
        datetime2 RevokedAt
    }
    ClientInvitations {
        guid Id PK
        guid ClientId FK
        nchar64 TokenHash UK
        datetime2 ExpiresAt
        int Status
    }
    Deliverables {
        guid Id PK
        guid ProjectId FK
        nvarchar32 Status
        guid PublishedVersionId FK
        rowversion RowVersion
    }
    DeliverableVersions {
        guid Id PK
        guid DeliverableId FK
        int VersionNumber
        nvarchar300 StorageKey UK
        datetime2 PublishedAt
    }
    DeliverableReviews {
        guid Id PK
        guid DeliverableVersionId FK
        guid ReviewerUserId FK
        guid ClientId FK
        nvarchar32 Decision
    }
    ChangeRequests {
        guid Id PK
        guid DeliverableId FK
        guid DeliverableVersionId FK
        guid ReviewId FK
        nvarchar32 Status
    }
    Notifications {
        guid Id PK
        guid UserId FK
        nvarchar40 Type
        bit IsRead
        guid ResourceId
    }
    ActivityLogs {
        guid Id PK
        guid WorkspaceId FK
        guid ProjectId FK
        guid TaskId FK
        guid ActorId FK
        nvarchar64 ActionType
    }
    UserPreferences {
        guid Id PK
        guid UserId FK, UK
        nvarchar64 TimeZone
        nchar3 Currency
    }
```

## Foreign keys explained

| Table.Column | → | Purpose / rule |
|---|---|---|
| Workspaces.OwnerId | AspNetUsers.Id | The single owner. Changes only via transfer-ownership. |
| WorkspaceMembers.WorkspaceId / UserId | Workspaces / AspNetUsers | Membership plus role. **Unique (WorkspaceId, UserId)**. |
| WorkspaceInvitations.WorkspaceId, InvitedById, AcceptedById | Workspaces / AspNetUsers | Who invited, who accepted. **Filtered unique (WorkspaceId, EmailNormalized) WHERE Status = Pending**. TokenHash is unique. |
| Projects.WorkspaceId, CreatedById | Workspaces / AspNetUsers | Tenant scope. Alternate key **(Id, WorkspaceId)** is used by client grants. |
| ProjectMembers.ProjectId / UserId / AddedById | Projects / AspNetUsers | Explicit project access. Composite PK (ProjectId, UserId). The service enforces that the user is a workspace member. |
| KanbanColumns.ProjectId | Projects | Board per project. **Unique (ProjectId, Name)**. Position ≥ 0 (check). |
| Tasks.ProjectId / ColumnId / CreatedById | Projects / KanbanColumns / AspNetUsers | ColumnId is nullable. A column is deleted only after its tasks move. |
| TaskAssignees.TaskId / UserId / AddedById | Tasks / AspNetUsers | Composite PK prevents duplicate assignment. |
| TaskChecklistItems.TaskId, CompletedById | Tasks / AspNetUsers | Positions are kept contiguous by the service. |
| TaskComments.TaskId / AuthorId | Tasks / AspNetUsers | Only the author edits. The author or a manager soft-deletes. |
| TaskAttachments.TaskId / UploadedById | Tasks / AspNetUsers | StorageKey is unique and random. |
| TaskDependencies.TaskId / DependsOnTaskId / CreatedById | Tasks / Tasks / AspNetUsers | Composite PK. Check `TaskId <> DependsOnTaskId`. Same project and acyclic are enforced in the service. |
| TimeEntries.UserId / ProjectId / TaskId | AspNetUsers / Projects / Tasks | TaskId is optional. Checks: `DurationSeconds >= 0` and `EndedAt >= StartedAt`. |
| TimerStates.UserId (PK) / ProjectId / TaskId | AspNetUsers / Projects / Tasks | **At most one timer per user**, enforced by the PK. |
| CalendarEvents.WorkspaceId / ProjectId / CreatedById | Workspaces / Projects / AspNetUsers | Check `EndAt >= StartAt`. |
| Clients.WorkspaceId / CreatedById | Workspaces / AspNetUsers | Alternate key **(Id, WorkspaceId)**. |
| ClientContacts.ClientId | Clients | — |
| ClientUsers.ClientId / UserId | Clients / AspNetUsers | Composite PK. Grants portal visibility only. |
| ClientInvitations.ClientId, InvitedById, AcceptedById | Clients / AspNetUsers | Filtered unique pending per (ClientId, EmailNormalized). |
| ClientProjectAccesses.(ClientId, WorkspaceId) | Clients.(Id, WorkspaceId) | **Composite FKs: the database rejects a grant across workspaces.** |
| ClientProjectAccesses.(ProjectId, WorkspaceId) | Projects.(Id, WorkspaceId) | Same as above. Filtered unique active (ClientId, ProjectId). |
| Deliverables.ProjectId / CreatedById / PublishedVersionId | Projects / AspNetUsers / DeliverableVersions | PublishedVersionId is nullable (circular link resolved by an update). |
| DeliverableVersions.DeliverableId / UploadedById | Deliverables / AspNetUsers | **Unique (DeliverableId, VersionNumber)**. VersionNumber ≥ 1. |
| DeliverableReviews.DeliverableId / DeliverableVersionId / ReviewerUserId / ClientId | … | **Unique (DeliverableVersionId, ReviewerUserId)**: one decision per reviewer per version. |
| ChangeRequests.DeliverableId / DeliverableVersionId / ReviewId / OpenedById / ResolvedById / ClientId | … | Linked to the review that created it, when one did. |
| Notifications.UserId | AspNetUsers | Index (UserId, IsRead, CreatedAt). |
| ActivityLogs.WorkspaceId / ProjectId / TaskId / ActorId | … | Indexes on (WorkspaceId, CreatedAt), (ProjectId, CreatedAt), (TaskId, CreatedAt). |
| UserPreferences.UserId | AspNetUsers | Unique, one row per user. |

## Storage conventions

- Enums are stored as `nvarchar(32)` strings (readable and stable), except invitation and grant `Status`, which are stored as `int` so the filtered unique indexes (`[Status] = 0`) are provider-neutral.
- Money: `decimal(18,2)` (`Projects.BudgetAmount`). No money is aggregated yet.
- Every `datetime2` value is UTC. A value converter forces `Kind=Utc` on read.
- `RowVersion` is SQL Server `rowversion`. Under SQLite (test fallback) it is emulated by the context.

---

## Migration `SecurityAndFeatureGaps` Additions

Generated in `backend/src/TaskFlow.Api/Data/Migrations/*_SecurityAndFeatureGaps.cs` and included in `docs/database/sql/TaskFlow_AllMigrations.sql`.

| Table / Column Changes | Purpose |
|---|---|
| `EmailOutboxMessages` | Persistent background SMTP queue (`Id`, `RecipientEmail`, `Subject`, `HtmlBody`, `TextBody`, `TemplateName`, `IdempotencyKey`, `Status`, `AttemptCount`, `MaxAttempts`, `NextAttemptAt`, `LastError`, `SentAt`, `CreatedAt`). |
| `SecurityAuditLogs` | Tamper-evident security audit events (`Id`, `WorkspaceId`, `ActorUserId`, `MaskedActorEmail`, `EventType`, `Outcome`, `IpPrefix`, `UserAgent`, `TraceId`, `Detail`, `CreatedAt`). |
| `UserSessions` | Server-tracked sessions for device revocation (`Id`, `UserId`, `SecurityStampSnapshot`, `UserAgent`, `IpPrefix`, `LastSeenAt`, `ExpiresAt`, `RevokedAt`, `CreatedAt`). |
| `ProjectMilestones` | Project milestones with optional client visibility (`Id`, `ProjectId`, `Title`, `Description`, `DueDate`, `Status`, `ShareWithClient`, `RowVersion`, `CreatedAt`, `UpdatedAt`). |
| `ProjectLabels` & `TaskLabels` | Project-scoped colored labels and M:N join table with `Tasks` (`RESTRICT` delete behavior). |
| `TaskTemplates` | Reusable workspace templates (`Id`, `WorkspaceId`, `Name`, `Title`, `Description`, `DefaultPriority`, `EstimateMinutes`, `ChecklistJson`, `CreatedById`, `CreatedAt`, `UpdatedAt`). |
| `DeliverableComments` | Plain deliverable discussion threads (`Id`, `DeliverableId`, `AuthorId`, `Body`, `IsInternal`, `CreatedAt`). |
| Extended columns | `AspNetUsers.IsDeleted`, `AspNetUsers.DeletedAt`; `Workspaces.RequireTwoFactorForAdmins`; `KanbanColumns.Color`, `KanbanColumns.EnforceWipLimit`; `Tasks.MilestoneId`, `Tasks.ArchivedById`; `TaskComments.ParentCommentId`; `TaskAttachments.CommentId`; `ChangeRequests.Title`, `ChangeRequests.Priority`. |
