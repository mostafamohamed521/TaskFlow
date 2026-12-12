IF OBJECT_ID(N'[__EFMigrationsHistory]') IS NULL
BEGIN
    CREATE TABLE [__EFMigrationsHistory] (
        [MigrationId] nvarchar(150) NOT NULL,
        [ProductVersion] nvarchar(32) NOT NULL,
        CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])
    );
END;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [AspNetRoles] (
        [Id] uniqueidentifier NOT NULL,
        [Name] nvarchar(256) NULL,
        [NormalizedName] nvarchar(256) NULL,
        [ConcurrencyStamp] nvarchar(max) NULL,
        CONSTRAINT [PK_AspNetRoles] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [AspNetUsers] (
        [Id] uniqueidentifier NOT NULL,
        [FullName] nvarchar(100) NOT NULL,
        [JobTitle] nvarchar(100) NULL,
        [AvatarStorageKey] nvarchar(300) NULL,
        [AvatarContentType] nvarchar(100) NULL,
        [CreatedAt] datetime2 NOT NULL,
        [LastLoginAt] datetime2 NULL,
        [UserName] nvarchar(256) NULL,
        [NormalizedUserName] nvarchar(256) NULL,
        [Email] nvarchar(256) NULL,
        [NormalizedEmail] nvarchar(256) NULL,
        [EmailConfirmed] bit NOT NULL,
        [PasswordHash] nvarchar(max) NULL,
        [SecurityStamp] nvarchar(max) NULL,
        [ConcurrencyStamp] nvarchar(max) NULL,
        [PhoneNumber] nvarchar(max) NULL,
        [PhoneNumberConfirmed] bit NOT NULL,
        [TwoFactorEnabled] bit NOT NULL,
        [LockoutEnd] datetimeoffset NULL,
        [LockoutEnabled] bit NOT NULL,
        [AccessFailedCount] int NOT NULL,
        CONSTRAINT [PK_AspNetUsers] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [AspNetRoleClaims] (
        [Id] int NOT NULL IDENTITY,
        [RoleId] uniqueidentifier NOT NULL,
        [ClaimType] nvarchar(max) NULL,
        [ClaimValue] nvarchar(max) NULL,
        CONSTRAINT [PK_AspNetRoleClaims] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_AspNetRoleClaims_AspNetRoles_RoleId] FOREIGN KEY ([RoleId]) REFERENCES [AspNetRoles] ([Id]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [AspNetUserClaims] (
        [Id] int NOT NULL IDENTITY,
        [UserId] uniqueidentifier NOT NULL,
        [ClaimType] nvarchar(max) NULL,
        [ClaimValue] nvarchar(max) NULL,
        CONSTRAINT [PK_AspNetUserClaims] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_AspNetUserClaims_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [AspNetUserLogins] (
        [LoginProvider] nvarchar(450) NOT NULL,
        [ProviderKey] nvarchar(450) NOT NULL,
        [ProviderDisplayName] nvarchar(max) NULL,
        [UserId] uniqueidentifier NOT NULL,
        CONSTRAINT [PK_AspNetUserLogins] PRIMARY KEY ([LoginProvider], [ProviderKey]),
        CONSTRAINT [FK_AspNetUserLogins_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [AspNetUserRoles] (
        [UserId] uniqueidentifier NOT NULL,
        [RoleId] uniqueidentifier NOT NULL,
        CONSTRAINT [PK_AspNetUserRoles] PRIMARY KEY ([UserId], [RoleId]),
        CONSTRAINT [FK_AspNetUserRoles_AspNetRoles_RoleId] FOREIGN KEY ([RoleId]) REFERENCES [AspNetRoles] ([Id]) ON DELETE CASCADE,
        CONSTRAINT [FK_AspNetUserRoles_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [AspNetUserTokens] (
        [UserId] uniqueidentifier NOT NULL,
        [LoginProvider] nvarchar(450) NOT NULL,
        [Name] nvarchar(450) NOT NULL,
        [Value] nvarchar(max) NULL,
        CONSTRAINT [PK_AspNetUserTokens] PRIMARY KEY ([UserId], [LoginProvider], [Name]),
        CONSTRAINT [FK_AspNetUserTokens_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [Notifications] (
        [Id] uniqueidentifier NOT NULL,
        [UserId] uniqueidentifier NOT NULL,
        [Type] nvarchar(40) NOT NULL,
        [Title] nvarchar(200) NOT NULL,
        [Body] nvarchar(1000) NOT NULL,
        [ResourceType] nvarchar(40) NULL,
        [ResourceId] uniqueidentifier NULL,
        [IsRead] bit NOT NULL,
        [ReadAt] datetime2 NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_Notifications] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Notifications_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [UserPreferences] (
        [Id] uniqueidentifier NOT NULL,
        [UserId] uniqueidentifier NOT NULL,
        [TimeZone] nvarchar(64) NOT NULL,
        [Currency] nchar(3) NOT NULL,
        [Language] nvarchar(10) NOT NULL,
        [Theme] nvarchar(32) NOT NULL,
        [WeekStartsOn] nvarchar(32) NOT NULL,
        [NotifyTaskAssigned] bit NOT NULL,
        [NotifyTaskComments] bit NOT NULL,
        [NotifyInvitations] bit NOT NULL,
        [NotifyDeliverables] bit NOT NULL,
        [NotifyProjectMembership] bit NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_UserPreferences] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_UserPreferences_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [Workspaces] (
        [Id] uniqueidentifier NOT NULL,
        [OwnerId] uniqueidentifier NOT NULL,
        [Name] nvarchar(100) NOT NULL,
        [Slug] nvarchar(120) NOT NULL,
        [Type] nvarchar(32) NOT NULL,
        [Description] nvarchar(4000) NULL,
        [IconStorageKey] nvarchar(300) NULL,
        [IconContentType] nvarchar(100) NULL,
        [TimeZone] nvarchar(64) NOT NULL,
        [Currency] nchar(3) NOT NULL,
        [IsArchived] bit NOT NULL,
        [ArchivedAt] datetime2 NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        [RowVersion] rowversion NOT NULL,
        CONSTRAINT [PK_Workspaces] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Workspaces_AspNetUsers_OwnerId] FOREIGN KEY ([OwnerId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [Clients] (
        [Id] uniqueidentifier NOT NULL,
        [WorkspaceId] uniqueidentifier NOT NULL,
        [DisplayName] nvarchar(200) NOT NULL,
        [CompanyName] nvarchar(200) NULL,
        [ContactEmail] nvarchar(256) NULL,
        [ContactEmailNormalized] nvarchar(256) NULL,
        [Phone] nvarchar(40) NULL,
        [Notes] nvarchar(4000) NULL,
        [Status] nvarchar(32) NOT NULL,
        [CreatedById] uniqueidentifier NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_Clients] PRIMARY KEY ([Id]),
        CONSTRAINT [AK_Clients_Id_WorkspaceId] UNIQUE ([Id], [WorkspaceId]),
        CONSTRAINT [FK_Clients_AspNetUsers_CreatedById] FOREIGN KEY ([CreatedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_Clients_Workspaces_WorkspaceId] FOREIGN KEY ([WorkspaceId]) REFERENCES [Workspaces] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [Projects] (
        [Id] uniqueidentifier NOT NULL,
        [WorkspaceId] uniqueidentifier NOT NULL,
        [Name] nvarchar(200) NOT NULL,
        [Description] nvarchar(4000) NULL,
        [Status] nvarchar(32) NOT NULL,
        [Priority] nvarchar(32) NOT NULL,
        [Visibility] nvarchar(32) NOT NULL,
        [StartDate] date NULL,
        [DueDate] date NULL,
        [BudgetAmount] decimal(18,2) NULL,
        [IsArchived] bit NOT NULL,
        [ArchivedAt] datetime2 NULL,
        [CreatedById] uniqueidentifier NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        [RowVersion] rowversion NOT NULL,
        CONSTRAINT [PK_Projects] PRIMARY KEY ([Id]),
        CONSTRAINT [AK_Projects_Id_WorkspaceId] UNIQUE ([Id], [WorkspaceId]),
        CONSTRAINT [FK_Projects_AspNetUsers_CreatedById] FOREIGN KEY ([CreatedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_Projects_Workspaces_WorkspaceId] FOREIGN KEY ([WorkspaceId]) REFERENCES [Workspaces] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [WorkspaceInvitations] (
        [Id] uniqueidentifier NOT NULL,
        [WorkspaceId] uniqueidentifier NOT NULL,
        [Email] nvarchar(256) NOT NULL,
        [EmailNormalized] nvarchar(256) NOT NULL,
        [Role] nvarchar(32) NOT NULL,
        [TokenHash] nchar(64) NOT NULL,
        [ExpiresAt] datetime2 NOT NULL,
        [Status] int NOT NULL,
        [InvitedById] uniqueidentifier NOT NULL,
        [AcceptedById] uniqueidentifier NULL,
        [CreatedAt] datetime2 NOT NULL,
        [RespondedAt] datetime2 NULL,
        [LastSentAt] datetime2 NULL,
        [SendCount] int NOT NULL,
        CONSTRAINT [PK_WorkspaceInvitations] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_WorkspaceInvitations_AspNetUsers_AcceptedById] FOREIGN KEY ([AcceptedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_WorkspaceInvitations_AspNetUsers_InvitedById] FOREIGN KEY ([InvitedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_WorkspaceInvitations_Workspaces_WorkspaceId] FOREIGN KEY ([WorkspaceId]) REFERENCES [Workspaces] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [WorkspaceMembers] (
        [Id] uniqueidentifier NOT NULL,
        [WorkspaceId] uniqueidentifier NOT NULL,
        [UserId] uniqueidentifier NOT NULL,
        [Role] nvarchar(32) NOT NULL,
        [JoinedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_WorkspaceMembers] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_WorkspaceMembers_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_WorkspaceMembers_Workspaces_WorkspaceId] FOREIGN KEY ([WorkspaceId]) REFERENCES [Workspaces] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [ClientContacts] (
        [Id] uniqueidentifier NOT NULL,
        [ClientId] uniqueidentifier NOT NULL,
        [FullName] nvarchar(100) NOT NULL,
        [Email] nvarchar(256) NULL,
        [Phone] nvarchar(40) NULL,
        [Title] nvarchar(100) NULL,
        [IsPrimary] bit NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_ClientContacts] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_ClientContacts_Clients_ClientId] FOREIGN KEY ([ClientId]) REFERENCES [Clients] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [ClientInvitations] (
        [Id] uniqueidentifier NOT NULL,
        [ClientId] uniqueidentifier NOT NULL,
        [Email] nvarchar(256) NOT NULL,
        [EmailNormalized] nvarchar(256) NOT NULL,
        [TokenHash] nchar(64) NOT NULL,
        [ExpiresAt] datetime2 NOT NULL,
        [Status] int NOT NULL,
        [InvitedById] uniqueidentifier NOT NULL,
        [AcceptedById] uniqueidentifier NULL,
        [CreatedAt] datetime2 NOT NULL,
        [RespondedAt] datetime2 NULL,
        CONSTRAINT [PK_ClientInvitations] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_ClientInvitations_AspNetUsers_AcceptedById] FOREIGN KEY ([AcceptedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_ClientInvitations_AspNetUsers_InvitedById] FOREIGN KEY ([InvitedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_ClientInvitations_Clients_ClientId] FOREIGN KEY ([ClientId]) REFERENCES [Clients] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [ClientUsers] (
        [ClientId] uniqueidentifier NOT NULL,
        [UserId] uniqueidentifier NOT NULL,
        [AddedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_ClientUsers] PRIMARY KEY ([ClientId], [UserId]),
        CONSTRAINT [FK_ClientUsers_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_ClientUsers_Clients_ClientId] FOREIGN KEY ([ClientId]) REFERENCES [Clients] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [CalendarEvents] (
        [Id] uniqueidentifier NOT NULL,
        [WorkspaceId] uniqueidentifier NOT NULL,
        [ProjectId] uniqueidentifier NULL,
        [Title] nvarchar(200) NOT NULL,
        [Description] nvarchar(4000) NULL,
        [Location] nvarchar(300) NULL,
        [StartAt] datetime2 NOT NULL,
        [EndAt] datetime2 NOT NULL,
        [AllDay] bit NOT NULL,
        [Visibility] nvarchar(32) NOT NULL,
        [CreatedById] uniqueidentifier NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_CalendarEvents] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_CalendarEvents_Range] CHECK ([EndAt] >= [StartAt]),
        CONSTRAINT [FK_CalendarEvents_AspNetUsers_CreatedById] FOREIGN KEY ([CreatedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_CalendarEvents_Projects_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [Projects] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_CalendarEvents_Workspaces_WorkspaceId] FOREIGN KEY ([WorkspaceId]) REFERENCES [Workspaces] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [ClientProjectAccesses] (
        [Id] uniqueidentifier NOT NULL,
        [WorkspaceId] uniqueidentifier NOT NULL,
        [ClientId] uniqueidentifier NOT NULL,
        [ProjectId] uniqueidentifier NOT NULL,
        [Status] int NOT NULL,
        [GrantedById] uniqueidentifier NOT NULL,
        [GrantedAt] datetime2 NOT NULL,
        [RevokedById] uniqueidentifier NULL,
        [RevokedAt] datetime2 NULL,
        CONSTRAINT [PK_ClientProjectAccesses] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_ClientProjectAccesses_AspNetUsers_GrantedById] FOREIGN KEY ([GrantedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_ClientProjectAccesses_AspNetUsers_RevokedById] FOREIGN KEY ([RevokedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_ClientProjectAccesses_Clients_ClientId_WorkspaceId] FOREIGN KEY ([ClientId], [WorkspaceId]) REFERENCES [Clients] ([Id], [WorkspaceId]) ON DELETE NO ACTION,
        CONSTRAINT [FK_ClientProjectAccesses_Projects_ProjectId_WorkspaceId] FOREIGN KEY ([ProjectId], [WorkspaceId]) REFERENCES [Projects] ([Id], [WorkspaceId]) ON DELETE NO ACTION,
        CONSTRAINT [FK_ClientProjectAccesses_Workspaces_WorkspaceId] FOREIGN KEY ([WorkspaceId]) REFERENCES [Workspaces] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [KanbanColumns] (
        [Id] uniqueidentifier NOT NULL,
        [ProjectId] uniqueidentifier NOT NULL,
        [Name] nvarchar(60) NOT NULL,
        [Position] int NOT NULL,
        [IsDefault] bit NOT NULL,
        [MappedStatus] nvarchar(32) NULL,
        [WipLimit] int NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_KanbanColumns] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_KanbanColumns_Position] CHECK ([Position] >= 0),
        CONSTRAINT [FK_KanbanColumns_Projects_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [Projects] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [ProjectMembers] (
        [ProjectId] uniqueidentifier NOT NULL,
        [UserId] uniqueidentifier NOT NULL,
        [AccessLevel] nvarchar(32) NOT NULL,
        [AddedAt] datetime2 NOT NULL,
        [AddedById] uniqueidentifier NOT NULL,
        CONSTRAINT [PK_ProjectMembers] PRIMARY KEY ([ProjectId], [UserId]),
        CONSTRAINT [FK_ProjectMembers_AspNetUsers_AddedById] FOREIGN KEY ([AddedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_ProjectMembers_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_ProjectMembers_Projects_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [Projects] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [Tasks] (
        [Id] uniqueidentifier NOT NULL,
        [ProjectId] uniqueidentifier NOT NULL,
        [ColumnId] uniqueidentifier NULL,
        [Title] nvarchar(200) NOT NULL,
        [Description] nvarchar(max) NULL,
        [Priority] nvarchar(32) NOT NULL,
        [Status] nvarchar(32) NOT NULL,
        [StartDate] date NULL,
        [DueDate] date NULL,
        [Position] int NOT NULL,
        [EstimateMinutes] int NULL,
        [CreatedById] uniqueidentifier NOT NULL,
        [IsArchived] bit NOT NULL,
        [ArchivedAt] datetime2 NULL,
        [CompletedAt] datetime2 NULL,
        [DeletedAt] datetime2 NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        [RowVersion] rowversion NOT NULL,
        CONSTRAINT [PK_Tasks] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_Tasks_Estimate] CHECK ([EstimateMinutes] IS NULL OR [EstimateMinutes] >= 0),
        CONSTRAINT [CK_Tasks_Position] CHECK ([Position] >= 0),
        CONSTRAINT [FK_Tasks_AspNetUsers_CreatedById] FOREIGN KEY ([CreatedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_Tasks_KanbanColumns_ColumnId] FOREIGN KEY ([ColumnId]) REFERENCES [KanbanColumns] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_Tasks_Projects_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [Projects] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [ActivityLogs] (
        [Id] uniqueidentifier NOT NULL,
        [WorkspaceId] uniqueidentifier NOT NULL,
        [ProjectId] uniqueidentifier NULL,
        [TaskId] uniqueidentifier NULL,
        [ActorId] uniqueidentifier NOT NULL,
        [ActionType] nvarchar(64) NOT NULL,
        [Summary] nvarchar(500) NOT NULL,
        [DetailsJson] nvarchar(4000) NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_ActivityLogs] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_ActivityLogs_AspNetUsers_ActorId] FOREIGN KEY ([ActorId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_ActivityLogs_Projects_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [Projects] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_ActivityLogs_Tasks_TaskId] FOREIGN KEY ([TaskId]) REFERENCES [Tasks] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_ActivityLogs_Workspaces_WorkspaceId] FOREIGN KEY ([WorkspaceId]) REFERENCES [Workspaces] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [TaskAssignees] (
        [TaskId] uniqueidentifier NOT NULL,
        [UserId] uniqueidentifier NOT NULL,
        [AddedAt] datetime2 NOT NULL,
        [AddedById] uniqueidentifier NOT NULL,
        CONSTRAINT [PK_TaskAssignees] PRIMARY KEY ([TaskId], [UserId]),
        CONSTRAINT [FK_TaskAssignees_AspNetUsers_AddedById] FOREIGN KEY ([AddedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_TaskAssignees_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_TaskAssignees_Tasks_TaskId] FOREIGN KEY ([TaskId]) REFERENCES [Tasks] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [TaskAttachments] (
        [Id] uniqueidentifier NOT NULL,
        [TaskId] uniqueidentifier NOT NULL,
        [StorageKey] nvarchar(300) NOT NULL,
        [OriginalName] nvarchar(255) NOT NULL,
        [ContentType] nvarchar(100) NOT NULL,
        [Size] bigint NOT NULL,
        [UploadedById] uniqueidentifier NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_TaskAttachments] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_TaskAttachments_Size] CHECK ([Size] >= 0),
        CONSTRAINT [FK_TaskAttachments_AspNetUsers_UploadedById] FOREIGN KEY ([UploadedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_TaskAttachments_Tasks_TaskId] FOREIGN KEY ([TaskId]) REFERENCES [Tasks] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [TaskChecklistItems] (
        [Id] uniqueidentifier NOT NULL,
        [TaskId] uniqueidentifier NOT NULL,
        [Title] nvarchar(300) NOT NULL,
        [IsCompleted] bit NOT NULL,
        [Position] int NOT NULL,
        [CompletedAt] datetime2 NULL,
        [CompletedById] uniqueidentifier NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_TaskChecklistItems] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_TaskChecklistItems_Position] CHECK ([Position] >= 0),
        CONSTRAINT [FK_TaskChecklistItems_AspNetUsers_CompletedById] FOREIGN KEY ([CompletedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_TaskChecklistItems_Tasks_TaskId] FOREIGN KEY ([TaskId]) REFERENCES [Tasks] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [TaskComments] (
        [Id] uniqueidentifier NOT NULL,
        [TaskId] uniqueidentifier NOT NULL,
        [AuthorId] uniqueidentifier NOT NULL,
        [Body] nvarchar(max) NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [EditedAt] datetime2 NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_TaskComments] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_TaskComments_AspNetUsers_AuthorId] FOREIGN KEY ([AuthorId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_TaskComments_Tasks_TaskId] FOREIGN KEY ([TaskId]) REFERENCES [Tasks] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [TaskDependencies] (
        [TaskId] uniqueidentifier NOT NULL,
        [DependsOnTaskId] uniqueidentifier NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [CreatedById] uniqueidentifier NOT NULL,
        CONSTRAINT [PK_TaskDependencies] PRIMARY KEY ([TaskId], [DependsOnTaskId]),
        CONSTRAINT [CK_TaskDependencies_NoSelf] CHECK ([TaskId] <> [DependsOnTaskId]),
        CONSTRAINT [FK_TaskDependencies_AspNetUsers_CreatedById] FOREIGN KEY ([CreatedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_TaskDependencies_Tasks_DependsOnTaskId] FOREIGN KEY ([DependsOnTaskId]) REFERENCES [Tasks] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_TaskDependencies_Tasks_TaskId] FOREIGN KEY ([TaskId]) REFERENCES [Tasks] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [TimeEntries] (
        [Id] uniqueidentifier NOT NULL,
        [UserId] uniqueidentifier NOT NULL,
        [ProjectId] uniqueidentifier NOT NULL,
        [TaskId] uniqueidentifier NULL,
        [StartedAt] datetime2 NOT NULL,
        [EndedAt] datetime2 NOT NULL,
        [DurationSeconds] bigint NOT NULL,
        [Description] nvarchar(1000) NULL,
        [IsBillable] bit NOT NULL,
        [Source] nvarchar(32) NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_TimeEntries] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_TimeEntries_Duration] CHECK ([DurationSeconds] >= 0),
        CONSTRAINT [CK_TimeEntries_Range] CHECK ([EndedAt] >= [StartedAt]),
        CONSTRAINT [FK_TimeEntries_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_TimeEntries_Projects_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [Projects] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_TimeEntries_Tasks_TaskId] FOREIGN KEY ([TaskId]) REFERENCES [Tasks] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [TimerStates] (
        [UserId] uniqueidentifier NOT NULL,
        [ProjectId] uniqueidentifier NOT NULL,
        [TaskId] uniqueidentifier NULL,
        [Description] nvarchar(1000) NULL,
        [IsBillable] bit NOT NULL,
        [Status] nvarchar(32) NOT NULL,
        [StartedAt] datetime2 NOT NULL,
        [RunningSince] datetime2 NULL,
        [AccumulatedSeconds] bigint NOT NULL,
        [RowVersion] rowversion NOT NULL,
        CONSTRAINT [PK_TimerStates] PRIMARY KEY ([UserId]),
        CONSTRAINT [CK_TimerStates_Accumulated] CHECK ([AccumulatedSeconds] >= 0),
        CONSTRAINT [FK_TimerStates_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_TimerStates_Projects_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [Projects] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_TimerStates_Tasks_TaskId] FOREIGN KEY ([TaskId]) REFERENCES [Tasks] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [ChangeRequests] (
        [Id] uniqueidentifier NOT NULL,
        [DeliverableId] uniqueidentifier NOT NULL,
        [DeliverableVersionId] uniqueidentifier NULL,
        [ReviewId] uniqueidentifier NULL,
        [OpenedById] uniqueidentifier NOT NULL,
        [ClientId] uniqueidentifier NULL,
        [Description] nvarchar(max) NOT NULL,
        [Status] nvarchar(32) NOT NULL,
        [ResolutionNote] nvarchar(2000) NULL,
        [ResolvedById] uniqueidentifier NULL,
        [CreatedAt] datetime2 NOT NULL,
        [ResolvedAt] datetime2 NULL,
        CONSTRAINT [PK_ChangeRequests] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_ChangeRequests_AspNetUsers_OpenedById] FOREIGN KEY ([OpenedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_ChangeRequests_AspNetUsers_ResolvedById] FOREIGN KEY ([ResolvedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_ChangeRequests_Clients_ClientId] FOREIGN KEY ([ClientId]) REFERENCES [Clients] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [DeliverableReviews] (
        [Id] uniqueidentifier NOT NULL,
        [DeliverableId] uniqueidentifier NOT NULL,
        [DeliverableVersionId] uniqueidentifier NOT NULL,
        [ReviewerUserId] uniqueidentifier NOT NULL,
        [ClientId] uniqueidentifier NULL,
        [Decision] nvarchar(32) NOT NULL,
        [Comment] nvarchar(max) NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_DeliverableReviews] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_DeliverableReviews_AspNetUsers_ReviewerUserId] FOREIGN KEY ([ReviewerUserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_DeliverableReviews_Clients_ClientId] FOREIGN KEY ([ClientId]) REFERENCES [Clients] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [Deliverables] (
        [Id] uniqueidentifier NOT NULL,
        [ProjectId] uniqueidentifier NOT NULL,
        [Title] nvarchar(200) NOT NULL,
        [Description] nvarchar(4000) NULL,
        [Status] nvarchar(32) NOT NULL,
        [CreatedById] uniqueidentifier NOT NULL,
        [PublishedVersionId] uniqueidentifier NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        [RowVersion] rowversion NOT NULL,
        CONSTRAINT [PK_Deliverables] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Deliverables_AspNetUsers_CreatedById] FOREIGN KEY ([CreatedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_Deliverables_Projects_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [Projects] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE TABLE [DeliverableVersions] (
        [Id] uniqueidentifier NOT NULL,
        [DeliverableId] uniqueidentifier NOT NULL,
        [VersionNumber] int NOT NULL,
        [StorageKey] nvarchar(300) NOT NULL,
        [OriginalName] nvarchar(255) NOT NULL,
        [ContentType] nvarchar(100) NOT NULL,
        [Size] bigint NOT NULL,
        [Notes] nvarchar(2000) NULL,
        [UploadedById] uniqueidentifier NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [PublishedAt] datetime2 NULL,
        CONSTRAINT [PK_DeliverableVersions] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_DeliverableVersions_Number] CHECK ([VersionNumber] >= 1),
        CONSTRAINT [CK_DeliverableVersions_Size] CHECK ([Size] >= 0),
        CONSTRAINT [FK_DeliverableVersions_AspNetUsers_UploadedById] FOREIGN KEY ([UploadedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_DeliverableVersions_Deliverables_DeliverableId] FOREIGN KEY ([DeliverableId]) REFERENCES [Deliverables] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ActivityLogs_ActorId] ON [ActivityLogs] ([ActorId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ActivityLogs_ProjectId_CreatedAt] ON [ActivityLogs] ([ProjectId], [CreatedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ActivityLogs_TaskId_CreatedAt] ON [ActivityLogs] ([TaskId], [CreatedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ActivityLogs_WorkspaceId_CreatedAt] ON [ActivityLogs] ([WorkspaceId], [CreatedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_AspNetRoleClaims_RoleId] ON [AspNetRoleClaims] ([RoleId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [RoleNameIndex] ON [AspNetRoles] ([NormalizedName]) WHERE [NormalizedName] IS NOT NULL');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_AspNetUserClaims_UserId] ON [AspNetUserClaims] ([UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_AspNetUserLogins_UserId] ON [AspNetUserLogins] ([UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_AspNetUserRoles_RoleId] ON [AspNetUserRoles] ([RoleId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [EmailIndex] ON [AspNetUsers] ([NormalizedEmail]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_AspNetUsers_FullName] ON [AspNetUsers] ([FullName]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [UserNameIndex] ON [AspNetUsers] ([NormalizedUserName]) WHERE [NormalizedUserName] IS NOT NULL');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_CalendarEvents_CreatedById] ON [CalendarEvents] ([CreatedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_CalendarEvents_ProjectId] ON [CalendarEvents] ([ProjectId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_CalendarEvents_WorkspaceId_StartAt_EndAt] ON [CalendarEvents] ([WorkspaceId], [StartAt], [EndAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ChangeRequests_ClientId] ON [ChangeRequests] ([ClientId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ChangeRequests_DeliverableId_Status] ON [ChangeRequests] ([DeliverableId], [Status]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ChangeRequests_DeliverableVersionId] ON [ChangeRequests] ([DeliverableVersionId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ChangeRequests_OpenedById] ON [ChangeRequests] ([OpenedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ChangeRequests_ResolvedById] ON [ChangeRequests] ([ResolvedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ChangeRequests_ReviewId] ON [ChangeRequests] ([ReviewId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ClientContacts_ClientId] ON [ClientContacts] ([ClientId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ClientInvitations_AcceptedById] ON [ClientInvitations] ([AcceptedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ClientInvitations_InvitedById] ON [ClientInvitations] ([InvitedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_ClientInvitations_TokenHash] ON [ClientInvitations] ([TokenHash]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [UX_ClientInvitations_Pending] ON [ClientInvitations] ([ClientId], [EmailNormalized]) WHERE [Status] = 0');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ClientProjectAccesses_ClientId_WorkspaceId] ON [ClientProjectAccesses] ([ClientId], [WorkspaceId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ClientProjectAccesses_GrantedById] ON [ClientProjectAccesses] ([GrantedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ClientProjectAccesses_ProjectId] ON [ClientProjectAccesses] ([ProjectId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ClientProjectAccesses_ProjectId_WorkspaceId] ON [ClientProjectAccesses] ([ProjectId], [WorkspaceId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ClientProjectAccesses_RevokedById] ON [ClientProjectAccesses] ([RevokedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ClientProjectAccesses_WorkspaceId] ON [ClientProjectAccesses] ([WorkspaceId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [UX_ClientProjectAccesses_Active] ON [ClientProjectAccesses] ([ClientId], [ProjectId]) WHERE [Status] = 0');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Clients_CreatedById] ON [Clients] ([CreatedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Clients_WorkspaceId_ContactEmailNormalized] ON [Clients] ([WorkspaceId], [ContactEmailNormalized]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Clients_WorkspaceId_Status_DisplayName] ON [Clients] ([WorkspaceId], [Status], [DisplayName]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ClientUsers_UserId] ON [ClientUsers] ([UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_DeliverableReviews_ClientId] ON [DeliverableReviews] ([ClientId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_DeliverableReviews_DeliverableId_CreatedAt] ON [DeliverableReviews] ([DeliverableId], [CreatedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_DeliverableReviews_DeliverableVersionId_ReviewerUserId] ON [DeliverableReviews] ([DeliverableVersionId], [ReviewerUserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_DeliverableReviews_ReviewerUserId] ON [DeliverableReviews] ([ReviewerUserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Deliverables_CreatedById] ON [Deliverables] ([CreatedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Deliverables_ProjectId_Status] ON [Deliverables] ([ProjectId], [Status]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Deliverables_PublishedVersionId] ON [Deliverables] ([PublishedVersionId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_DeliverableVersions_DeliverableId_VersionNumber] ON [DeliverableVersions] ([DeliverableId], [VersionNumber]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_DeliverableVersions_StorageKey] ON [DeliverableVersions] ([StorageKey]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_DeliverableVersions_UploadedById] ON [DeliverableVersions] ([UploadedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_KanbanColumns_ProjectId_Name] ON [KanbanColumns] ([ProjectId], [Name]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_KanbanColumns_ProjectId_Position] ON [KanbanColumns] ([ProjectId], [Position]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Notifications_UserId_IsRead_CreatedAt] ON [Notifications] ([UserId], [IsRead], [CreatedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ProjectMembers_AddedById] ON [ProjectMembers] ([AddedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_ProjectMembers_UserId] ON [ProjectMembers] ([UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Projects_CreatedById] ON [Projects] ([CreatedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Projects_DueDate] ON [Projects] ([DueDate]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Projects_Name] ON [Projects] ([Name]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Projects_WorkspaceId_IsArchived_Status] ON [Projects] ([WorkspaceId], [IsArchived], [Status]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_TaskAssignees_AddedById] ON [TaskAssignees] ([AddedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_TaskAssignees_UserId] ON [TaskAssignees] ([UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_TaskAttachments_StorageKey] ON [TaskAttachments] ([StorageKey]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_TaskAttachments_TaskId] ON [TaskAttachments] ([TaskId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_TaskAttachments_UploadedById] ON [TaskAttachments] ([UploadedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_TaskChecklistItems_CompletedById] ON [TaskChecklistItems] ([CompletedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_TaskChecklistItems_TaskId_Position] ON [TaskChecklistItems] ([TaskId], [Position]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_TaskComments_AuthorId] ON [TaskComments] ([AuthorId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_TaskComments_TaskId_CreatedAt] ON [TaskComments] ([TaskId], [CreatedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_TaskDependencies_CreatedById] ON [TaskDependencies] ([CreatedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_TaskDependencies_DependsOnTaskId] ON [TaskDependencies] ([DependsOnTaskId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Tasks_ColumnId_Position] ON [Tasks] ([ColumnId], [Position]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Tasks_CompletedAt] ON [Tasks] ([CompletedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Tasks_CreatedById] ON [Tasks] ([CreatedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Tasks_DueDate] ON [Tasks] ([DueDate]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Tasks_ProjectId_IsArchived_Status] ON [Tasks] ([ProjectId], [IsArchived], [Status]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_TimeEntries_ProjectId_StartedAt] ON [TimeEntries] ([ProjectId], [StartedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_TimeEntries_TaskId] ON [TimeEntries] ([TaskId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_TimeEntries_UserId_StartedAt] ON [TimeEntries] ([UserId], [StartedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_TimerStates_ProjectId] ON [TimerStates] ([ProjectId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_TimerStates_TaskId] ON [TimerStates] ([TaskId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_UserPreferences_UserId] ON [UserPreferences] ([UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_WorkspaceInvitations_AcceptedById] ON [WorkspaceInvitations] ([AcceptedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_WorkspaceInvitations_EmailNormalized] ON [WorkspaceInvitations] ([EmailNormalized]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_WorkspaceInvitations_InvitedById] ON [WorkspaceInvitations] ([InvitedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_WorkspaceInvitations_TokenHash] ON [WorkspaceInvitations] ([TokenHash]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [UX_WorkspaceInvitations_Pending] ON [WorkspaceInvitations] ([WorkspaceId], [EmailNormalized]) WHERE [Status] = 0');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_WorkspaceMembers_UserId] ON [WorkspaceMembers] ([UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_WorkspaceMembers_WorkspaceId_UserId] ON [WorkspaceMembers] ([WorkspaceId], [UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Workspaces_IsArchived] ON [Workspaces] ([IsArchived]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Workspaces_OwnerId] ON [Workspaces] ([OwnerId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Workspaces_Slug] ON [Workspaces] ([Slug]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    ALTER TABLE [ChangeRequests] ADD CONSTRAINT [FK_ChangeRequests_DeliverableReviews_ReviewId] FOREIGN KEY ([ReviewId]) REFERENCES [DeliverableReviews] ([Id]) ON DELETE NO ACTION;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    ALTER TABLE [ChangeRequests] ADD CONSTRAINT [FK_ChangeRequests_DeliverableVersions_DeliverableVersionId] FOREIGN KEY ([DeliverableVersionId]) REFERENCES [DeliverableVersions] ([Id]) ON DELETE NO ACTION;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    ALTER TABLE [ChangeRequests] ADD CONSTRAINT [FK_ChangeRequests_Deliverables_DeliverableId] FOREIGN KEY ([DeliverableId]) REFERENCES [Deliverables] ([Id]) ON DELETE NO ACTION;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    ALTER TABLE [DeliverableReviews] ADD CONSTRAINT [FK_DeliverableReviews_DeliverableVersions_DeliverableVersionId] FOREIGN KEY ([DeliverableVersionId]) REFERENCES [DeliverableVersions] ([Id]) ON DELETE NO ACTION;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    ALTER TABLE [DeliverableReviews] ADD CONSTRAINT [FK_DeliverableReviews_Deliverables_DeliverableId] FOREIGN KEY ([DeliverableId]) REFERENCES [Deliverables] ([Id]) ON DELETE NO ACTION;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    ALTER TABLE [Deliverables] ADD CONSTRAINT [FK_Deliverables_DeliverableVersions_PublishedVersionId] FOREIGN KEY ([PublishedVersionId]) REFERENCES [DeliverableVersions] ([Id]) ON DELETE NO ACTION;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211151636_InitialCreate'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261211151636_InitialCreate', N'10.0.16');
END;

COMMIT;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    ALTER TABLE [Workspaces] ADD [RequireTwoFactorForAdmins] bit NOT NULL DEFAULT CAST(0 AS bit);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    ALTER TABLE [Tasks] ADD [ArchivedById] uniqueidentifier NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    ALTER TABLE [Tasks] ADD [MilestoneId] uniqueidentifier NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    ALTER TABLE [TaskComments] ADD [ParentCommentId] uniqueidentifier NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    ALTER TABLE [TaskAttachments] ADD [CommentId] uniqueidentifier NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    ALTER TABLE [KanbanColumns] ADD [Color] nvarchar(16) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    ALTER TABLE [KanbanColumns] ADD [EnforceWipLimit] bit NOT NULL DEFAULT CAST(0 AS bit);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    ALTER TABLE [ChangeRequests] ADD [Priority] nvarchar(32) NOT NULL DEFAULT N'';
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    ALTER TABLE [ChangeRequests] ADD [Title] nvarchar(200) NOT NULL DEFAULT N'';
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    ALTER TABLE [AspNetUsers] ADD [DeletedAt] datetime2 NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    ALTER TABLE [AspNetUsers] ADD [IsDeleted] bit NOT NULL DEFAULT CAST(0 AS bit);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE TABLE [DeliverableComments] (
        [Id] uniqueidentifier NOT NULL,
        [DeliverableId] uniqueidentifier NOT NULL,
        [AuthorId] uniqueidentifier NOT NULL,
        [Body] nvarchar(max) NOT NULL,
        [IsInternal] bit NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_DeliverableComments] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_DeliverableComments_AspNetUsers_AuthorId] FOREIGN KEY ([AuthorId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_DeliverableComments_Deliverables_DeliverableId] FOREIGN KEY ([DeliverableId]) REFERENCES [Deliverables] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE TABLE [EmailOutboxMessages] (
        [Id] uniqueidentifier NOT NULL,
        [IdempotencyKey] nvarchar(128) NULL,
        [TemplateName] nvarchar(64) NOT NULL,
        [ToEmail] nvarchar(256) NOT NULL,
        [Subject] nvarchar(300) NOT NULL,
        [HtmlBody] nvarchar(max) NOT NULL,
        [TextBody] nvarchar(max) NOT NULL,
        [Status] int NOT NULL,
        [AttemptCount] int NOT NULL,
        [MaxAttempts] int NOT NULL,
        [NextAttemptAt] datetime2 NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [SentAt] datetime2 NULL,
        [LastError] nvarchar(1000) NULL,
        CONSTRAINT [PK_EmailOutboxMessages] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE TABLE [ProjectLabels] (
        [Id] uniqueidentifier NOT NULL,
        [ProjectId] uniqueidentifier NOT NULL,
        [Name] nvarchar(40) NOT NULL,
        [Color] nvarchar(16) NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_ProjectLabels] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_ProjectLabels_Projects_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [Projects] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE TABLE [ProjectMilestones] (
        [Id] uniqueidentifier NOT NULL,
        [ProjectId] uniqueidentifier NOT NULL,
        [Title] nvarchar(200) NOT NULL,
        [Description] nvarchar(4000) NULL,
        [DueDate] date NULL,
        [Status] nvarchar(32) NOT NULL,
        [ShareWithClient] bit NOT NULL,
        [CreatedById] uniqueidentifier NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        [RowVersion] rowversion NOT NULL,
        CONSTRAINT [PK_ProjectMilestones] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_ProjectMilestones_AspNetUsers_CreatedById] FOREIGN KEY ([CreatedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_ProjectMilestones_Projects_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [Projects] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE TABLE [SecurityAuditLogs] (
        [Id] uniqueidentifier NOT NULL,
        [WorkspaceId] uniqueidentifier NULL,
        [ActorUserId] uniqueidentifier NULL,
        [TargetUserId] uniqueidentifier NULL,
        [EventType] nvarchar(64) NOT NULL,
        [Outcome] nvarchar(32) NOT NULL,
        [MaskedEmail] nvarchar(256) NULL,
        [IpPrefix] nvarchar(64) NULL,
        [UserAgent] nvarchar(300) NULL,
        [Details] nvarchar(1000) NULL,
        [TraceId] nvarchar(64) NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_SecurityAuditLogs] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE TABLE [TaskTemplates] (
        [Id] uniqueidentifier NOT NULL,
        [WorkspaceId] uniqueidentifier NOT NULL,
        [Name] nvarchar(100) NOT NULL,
        [Title] nvarchar(200) NOT NULL,
        [Description] nvarchar(max) NULL,
        [DefaultPriority] nvarchar(32) NOT NULL,
        [EstimateMinutes] int NULL,
        [ChecklistJson] nvarchar(4000) NULL,
        [CreatedById] uniqueidentifier NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_TaskTemplates] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_TaskTemplates_AspNetUsers_CreatedById] FOREIGN KEY ([CreatedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_TaskTemplates_Workspaces_WorkspaceId] FOREIGN KEY ([WorkspaceId]) REFERENCES [Workspaces] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE TABLE [UserSessions] (
        [Id] uniqueidentifier NOT NULL,
        [UserId] uniqueidentifier NOT NULL,
        [UserAgent] nvarchar(300) NULL,
        [IpPrefix] nvarchar(64) NULL,
        [CreatedAt] datetime2 NOT NULL,
        [LastSeenAt] datetime2 NOT NULL,
        [ExpiresAt] datetime2 NOT NULL,
        [IsRevoked] bit NOT NULL,
        [RevokedAt] datetime2 NULL,
        CONSTRAINT [PK_UserSessions] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_UserSessions_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE TABLE [TaskLabels] (
        [TaskId] uniqueidentifier NOT NULL,
        [LabelId] uniqueidentifier NOT NULL,
        CONSTRAINT [PK_TaskLabels] PRIMARY KEY ([TaskId], [LabelId]),
        CONSTRAINT [FK_TaskLabels_ProjectLabels_LabelId] FOREIGN KEY ([LabelId]) REFERENCES [ProjectLabels] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_TaskLabels_Tasks_TaskId] FOREIGN KEY ([TaskId]) REFERENCES [Tasks] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_Tasks_ArchivedById] ON [Tasks] ([ArchivedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_Tasks_MilestoneId] ON [Tasks] ([MilestoneId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_TaskComments_ParentCommentId] ON [TaskComments] ([ParentCommentId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_TaskAttachments_CommentId] ON [TaskAttachments] ([CommentId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_DeliverableComments_AuthorId] ON [DeliverableComments] ([AuthorId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_DeliverableComments_DeliverableId_CreatedAt] ON [DeliverableComments] ([DeliverableId], [CreatedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_EmailOutboxMessages_Status_NextAttemptAt] ON [EmailOutboxMessages] ([Status], [NextAttemptAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [UX_EmailOutboxMessages_Idempotency] ON [EmailOutboxMessages] ([IdempotencyKey]) WHERE [IdempotencyKey] IS NOT NULL AND [Status] <> 3');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE UNIQUE INDEX [IX_ProjectLabels_ProjectId_Name] ON [ProjectLabels] ([ProjectId], [Name]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_ProjectMilestones_CreatedById] ON [ProjectMilestones] ([CreatedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_ProjectMilestones_ProjectId_DueDate] ON [ProjectMilestones] ([ProjectId], [DueDate]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_SecurityAuditLogs_ActorUserId_CreatedAt] ON [SecurityAuditLogs] ([ActorUserId], [CreatedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_SecurityAuditLogs_CreatedAt] ON [SecurityAuditLogs] ([CreatedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_SecurityAuditLogs_EventType_CreatedAt] ON [SecurityAuditLogs] ([EventType], [CreatedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_SecurityAuditLogs_WorkspaceId_CreatedAt] ON [SecurityAuditLogs] ([WorkspaceId], [CreatedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_TaskLabels_LabelId] ON [TaskLabels] ([LabelId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_TaskTemplates_CreatedById] ON [TaskTemplates] ([CreatedById]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_TaskTemplates_WorkspaceId_Name] ON [TaskTemplates] ([WorkspaceId], [Name]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    CREATE INDEX [IX_UserSessions_UserId_IsRevoked_ExpiresAt] ON [UserSessions] ([UserId], [IsRevoked], [ExpiresAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    ALTER TABLE [TaskAttachments] ADD CONSTRAINT [FK_TaskAttachments_TaskComments_CommentId] FOREIGN KEY ([CommentId]) REFERENCES [TaskComments] ([Id]) ON DELETE NO ACTION;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    ALTER TABLE [TaskComments] ADD CONSTRAINT [FK_TaskComments_TaskComments_ParentCommentId] FOREIGN KEY ([ParentCommentId]) REFERENCES [TaskComments] ([Id]) ON DELETE NO ACTION;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    ALTER TABLE [Tasks] ADD CONSTRAINT [FK_Tasks_AspNetUsers_ArchivedById] FOREIGN KEY ([ArchivedById]) REFERENCES [AspNetUsers] ([Id]) ON DELETE NO ACTION;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    ALTER TABLE [Tasks] ADD CONSTRAINT [FK_Tasks_ProjectMilestones_MilestoneId] FOREIGN KEY ([MilestoneId]) REFERENCES [ProjectMilestones] ([Id]) ON DELETE NO ACTION;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261211180354_SecurityAndFeatureGaps'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261211180354_SecurityAndFeatureGaps', N'10.0.16');
END;

COMMIT;
GO

