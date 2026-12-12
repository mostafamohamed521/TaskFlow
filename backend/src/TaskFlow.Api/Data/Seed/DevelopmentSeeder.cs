using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Infrastructure.Storage;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Clients;
using TaskFlow.Api.Features.Deliverables;
using TaskFlow.Api.Features.Kanban;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.TimeTracking;
using TaskFlow.Api.Features.Users;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Data.Seed;

/// <summary>
/// Repeatable, idempotent demo data for local development. Runs only when <c>Seed:Enabled=true</c> AND a
/// <c>Seed:DemoPassword</c> is supplied via environment variable / user-secrets (never committed).
/// Demo accounts: owner@taskflow.local, admin@taskflow.local, member@taskflow.local, viewer@taskflow.local, client@taskflow.local.
/// </summary>
public sealed class DevelopmentSeeder(
    TaskFlowDbContext db,
    UserManager<ApplicationUser> users,
    IOptions<SeedSettings> options,
    IOptions<FileStorageSettings> storageOptions,
    IHostEnvironment env,
    ILogger<DevelopmentSeeder> logger)
{
    public const string DemoWorkspaceSlug = "taskflow-demo-studio";

    public async Task SeedAsync(CancellationToken ct)
    {
        var settings = options.Value;
        if (!settings.Enabled) return;
        if (string.IsNullOrWhiteSpace(settings.DemoPassword))
        {
            logger.LogWarning("Seed:Enabled is true but Seed:DemoPassword is not set; skipping demo data.");
            return;
        }
        if (await db.Workspaces.AnyAsync(w => w.Slug == DemoWorkspaceSlug, ct))
        {
            logger.LogInformation("Demo data already present.");
            return;
        }

        var now = DateTime.UtcNow;
        var owner = await EnsureUserAsync("owner@taskflow.local", "Nour Owner", settings.DemoPassword);
        var admin = await EnsureUserAsync("admin@taskflow.local", "Adam Admin", settings.DemoPassword);
        var member = await EnsureUserAsync("member@taskflow.local", "Mona Member", settings.DemoPassword);
        var viewer = await EnsureUserAsync("viewer@taskflow.local", "Victor Viewer", settings.DemoPassword);
        var clientUser = await EnsureUserAsync("client@taskflow.local", "Cara Client", settings.DemoPassword);

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var ws = new Workspace
        {
            Id = Guid.CreateVersion7(), OwnerId = owner.Id, Name = "TaskFlow Demo Studio", Slug = DemoWorkspaceSlug, Type = WorkspaceType.Company,
            Description = "Seeded demo workspace", TimeZone = "Africa/Cairo", Currency = "EGP", CreatedAt = now
        };
        db.Workspaces.Add(ws);
        foreach (var (user, role) in new[] { (owner, WorkspaceRole.Owner), (admin, WorkspaceRole.Admin), (member, WorkspaceRole.Member), (viewer, WorkspaceRole.Viewer) })
            db.WorkspaceMembers.Add(new WorkspaceMember { Id = Guid.CreateVersion7(), WorkspaceId = ws.Id, UserId = user.Id, Role = role, JoinedAt = now });

        var project = new Project
        {
            Id = Guid.CreateVersion7(), WorkspaceId = ws.Id, Name = "Website Redesign", Description = "Brand refresh and new marketing site.",
            Status = ProjectStatus.Active, Priority = Priority.High, Visibility = ProjectVisibility.Workspace,
            StartDate = DateOnly.FromDateTime(now.AddDays(-10)), DueDate = DateOnly.FromDateTime(now.AddDays(30)), CreatedById = owner.Id, CreatedAt = now
        };
        db.Projects.Add(project);
        db.ProjectMembers.Add(new ProjectMember { ProjectId = project.Id, UserId = owner.Id, AccessLevel = ProjectAccessLevel.Manager, AddedAt = now, AddedById = owner.Id });
        db.ProjectMembers.Add(new ProjectMember { ProjectId = project.Id, UserId = member.Id, AccessLevel = ProjectAccessLevel.Editor, AddedAt = now, AddedById = owner.Id });

        var columns = ProjectService.DefaultColumns.Select((c, i) => new KanbanColumn
        {
            Id = Guid.CreateVersion7(), ProjectId = project.Id, Name = c.Name, Position = i, IsDefault = i == 0, MappedStatus = c.Status, CreatedAt = now
        }).ToList();
        db.KanbanColumns.AddRange(columns);

        var seedTasks = new[]
        {
            ("Collect brand assets", TaskItemStatus.Done, Priority.Medium, -8, -3),
            ("Wireframe home page", TaskItemStatus.InProgress, Priority.High, -4, 3),
            ("Design system tokens", TaskItemStatus.InReview, Priority.Medium, -2, 5),
            ("Write launch copy", TaskItemStatus.Todo, Priority.Low, 2, 12),
            ("QA on mobile", TaskItemStatus.Todo, Priority.Urgent, 10, 20)
        };
        var tasks = new List<TaskItem>();
        foreach (var (title, status, priority, startOffset, dueOffset) in seedTasks)
        {
            var column = columns.First(c => c.MappedStatus == status);
            var t = new TaskItem
            {
                Id = Guid.CreateVersion7(), ProjectId = project.Id, ColumnId = column.Id, Title = title, Status = status, Priority = priority,
                StartDate = DateOnly.FromDateTime(now.AddDays(startOffset)), DueDate = DateOnly.FromDateTime(now.AddDays(dueOffset)),
                Position = tasks.Count(x => x.ColumnId == column.Id), CreatedById = owner.Id, CreatedAt = now,
                CompletedAt = status == TaskItemStatus.Done ? now.AddDays(-3) : null
            };
            tasks.Add(t);
            db.Tasks.Add(t);
            db.TaskAssignees.Add(new TaskAssignee { TaskId = t.Id, UserId = member.Id, AddedAt = now, AddedById = owner.Id });
        }
        db.TaskChecklistItems.Add(new TaskChecklistItem { Id = Guid.CreateVersion7(), TaskId = tasks[1].Id, Title = "Desktop layout", IsCompleted = true, Position = 0, CompletedAt = now, CreatedAt = now });
        db.TaskChecklistItems.Add(new TaskChecklistItem { Id = Guid.CreateVersion7(), TaskId = tasks[1].Id, Title = "Mobile layout", Position = 1, CreatedAt = now });
        db.TaskDependencies.Add(new TaskDependency { TaskId = tasks[4].Id, DependsOnTaskId = tasks[1].Id, CreatedAt = now, CreatedById = owner.Id });
        db.TimeEntries.Add(new TimeEntry
        {
            Id = Guid.CreateVersion7(), UserId = member.Id, ProjectId = project.Id, TaskId = tasks[1].Id, StartedAt = now.AddDays(-1).AddHours(-3),
            EndedAt = now.AddDays(-1), DurationSeconds = 3 * 3600, Description = "Wireframing session", IsBillable = true, Source = TimeEntrySource.Manual, CreatedAt = now
        });

        var client = new Client
        {
            Id = Guid.CreateVersion7(), WorkspaceId = ws.Id, DisplayName = "Nile Coffee Co.", CompanyName = "Nile Coffee Company",
            ContactEmail = clientUser.Email, ContactEmailNormalized = clientUser.NormalizedEmail, CreatedById = owner.Id, CreatedAt = now
        };
        db.Clients.Add(client);
        db.ClientUsers.Add(new ClientUser { ClientId = client.Id, UserId = clientUser.Id, AddedAt = now });
        db.ClientProjectAccesses.Add(new ClientProjectAccess
        {
            Id = Guid.CreateVersion7(), WorkspaceId = ws.Id, ClientId = client.Id, ProjectId = project.Id, Status = ClientAccessStatus.Active, GrantedById = owner.Id, GrantedAt = now
        });

        // A small text file as the first deliverable version (written through the private storage root).
        var key = $"deliverable/seed/{Guid.NewGuid():N}.txt";
        var root = Path.GetFullPath(Path.IsPathRooted(storageOptions.Value.RootPath) ? storageOptions.Value.RootPath : Path.Combine(env.ContentRootPath, storageOptions.Value.RootPath));
        var path = Path.Combine(root, key);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var bytes = Encoding.UTF8.GetBytes("TaskFlow demo deliverable: homepage concept v1.\n");
        await File.WriteAllBytesAsync(path, bytes, ct);

        var deliverable = new Deliverable
        {
            Id = Guid.CreateVersion7(), ProjectId = project.Id, Title = "Homepage concept", Description = "First concept for client review.",
            Status = DeliverableStatus.Draft, CreatedById = owner.Id, CreatedAt = now
        };
        db.Deliverables.Add(deliverable);
        var version = new DeliverableVersion
        {
            Id = Guid.CreateVersion7(), DeliverableId = deliverable.Id, VersionNumber = 1, StorageKey = key, OriginalName = "homepage-concept-v1.txt",
            ContentType = "text/plain", Size = bytes.Length, UploadedById = owner.Id, CreatedAt = now
        };
        db.DeliverableVersions.Add(version);
        await db.SaveChangesAsync(ct);

        deliverable.PublishedVersionId = version.Id;
        deliverable.Status = DeliverableStatus.InReview;
        version.PublishedAt = now;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        foreach (var u in new[] { owner, admin, member, viewer, clientUser })
            if (!await db.UserPreferences.AnyAsync(p => p.UserId == u.Id, ct))
                db.UserPreferences.Add(new UserPreference { Id = Guid.CreateVersion7(), UserId = u.Id, TimeZone = "Africa/Cairo", Currency = "EGP" });
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Seeded demo workspace {Slug}", DemoWorkspaceSlug);
    }

    private async Task<ApplicationUser> EnsureUserAsync(string email, string name, string password)
    {
        var existing = await users.FindByEmailAsync(email);
        if (existing is not null) return existing;
        var user = new ApplicationUser { Id = Guid.CreateVersion7(), UserName = email, Email = email, FullName = name, EmailConfirmed = true, CreatedAt = DateTime.UtcNow };
        var result = await users.CreateAsync(user, password);
        if (!result.Succeeded)
            throw new InvalidOperationException("Demo user creation failed: " + string.Join("; ", result.Errors.Select(e => e.Description)));
        return user;
    }
}
