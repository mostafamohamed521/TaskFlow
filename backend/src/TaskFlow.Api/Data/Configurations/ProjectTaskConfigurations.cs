using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Kanban;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Data.Configurations;

public sealed class ProjectConfiguration : IEntityTypeConfiguration<Project>
{
    public void Configure(EntityTypeBuilder<Project> b)
    {
        b.ToTable("Projects");
        b.HasKey(p => p.Id);
        // Alternate key used by the composite FK from ClientProjectAccess (cross-workspace protection).
        b.HasAlternateKey(p => new { p.Id, p.WorkspaceId });
        b.Property(p => p.Name).HasMaxLength(Lengths.Title).IsRequired();
        b.Property(p => p.Description).HasMaxLength(Lengths.Description);
        b.Property(p => p.Status).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.Property(p => p.Priority).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.Property(p => p.Visibility).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.Property(p => p.BudgetAmount).HasPrecision(18, 2);
        b.HasOne(p => p.Workspace).WithMany().HasForeignKey(p => p.WorkspaceId);
        b.HasOne(p => p.CreatedBy).WithMany().HasForeignKey(p => p.CreatedById);
        b.HasIndex(p => new { p.WorkspaceId, p.IsArchived, p.Status });
        b.HasIndex(p => p.DueDate);
        b.HasIndex(p => p.Name);
    }
}

public sealed class ProjectMemberConfiguration : IEntityTypeConfiguration<ProjectMember>
{
    public void Configure(EntityTypeBuilder<ProjectMember> b)
    {
        b.ToTable("ProjectMembers");
        b.HasKey(m => new { m.ProjectId, m.UserId });
        b.HasIndex(m => m.UserId);
        b.Property(m => m.AccessLevel).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.HasOne(m => m.Project).WithMany(p => p.Members).HasForeignKey(m => m.ProjectId);
        b.HasOne(m => m.User).WithMany().HasForeignKey(m => m.UserId);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(m => m.AddedById);
    }
}

public sealed class ActivityLogConfiguration : IEntityTypeConfiguration<ActivityLog>
{
    public void Configure(EntityTypeBuilder<ActivityLog> b)
    {
        b.ToTable("ActivityLogs");
        b.HasKey(a => a.Id);
        b.Property(a => a.ActionType).HasMaxLength(64).IsRequired();
        b.Property(a => a.Summary).HasMaxLength(500).IsRequired();
        b.Property(a => a.DetailsJson).HasMaxLength(Lengths.Description);
        b.HasOne<Workspace>().WithMany().HasForeignKey(a => a.WorkspaceId);
        b.HasOne<Project>().WithMany().HasForeignKey(a => a.ProjectId);
        b.HasOne<TaskItem>().WithMany().HasForeignKey(a => a.TaskId).IsRequired(false);
        b.HasOne(a => a.Actor).WithMany().HasForeignKey(a => a.ActorId);
        b.HasIndex(a => new { a.WorkspaceId, a.CreatedAt });
        b.HasIndex(a => new { a.ProjectId, a.CreatedAt });
        b.HasIndex(a => new { a.TaskId, a.CreatedAt });
    }
}

public sealed class KanbanColumnConfiguration : IEntityTypeConfiguration<KanbanColumn>
{
    public void Configure(EntityTypeBuilder<KanbanColumn> b)
    {
        b.ToTable("KanbanColumns");
        b.HasKey(c => c.Id);
        b.Property(c => c.Name).HasMaxLength(60).IsRequired();
        b.Property(c => c.MappedStatus).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.Property(c => c.Color).HasMaxLength(16);
        b.HasOne(c => c.Project).WithMany().HasForeignKey(c => c.ProjectId);
        b.HasIndex(c => new { c.ProjectId, c.Name }).IsUnique();
        b.HasIndex(c => new { c.ProjectId, c.Position });
        b.ToTable(t => t.HasCheckConstraint("CK_KanbanColumns_Position", "[Position] >= 0"));
    }
}

public sealed class TaskItemConfiguration : IEntityTypeConfiguration<TaskItem>
{
    public void Configure(EntityTypeBuilder<TaskItem> b)
    {
        b.ToTable("Tasks", t =>
        {
            t.HasCheckConstraint("CK_Tasks_Position", "[Position] >= 0");
            t.HasCheckConstraint("CK_Tasks_Estimate", "[EstimateMinutes] IS NULL OR [EstimateMinutes] >= 0");
        });
        b.HasKey(t => t.Id);
        b.Property(t => t.Title).HasMaxLength(Lengths.Title).IsRequired();
        b.Property(t => t.Description).HasMaxLength(Lengths.Description * 2);
        b.Property(t => t.Priority).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.Property(t => t.Status).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.HasOne(t => t.Project).WithMany().HasForeignKey(t => t.ProjectId);
        b.HasOne(t => t.Column).WithMany().HasForeignKey(t => t.ColumnId);
        b.HasOne(t => t.Milestone).WithMany().HasForeignKey(t => t.MilestoneId).IsRequired(false);
        b.HasOne(t => t.CreatedBy).WithMany().HasForeignKey(t => t.CreatedById);
        b.HasOne(t => t.ArchivedBy).WithMany().HasForeignKey(t => t.ArchivedById).IsRequired(false);
        b.HasQueryFilter(t => t.DeletedAt == null);
        b.HasIndex(t => new { t.ProjectId, t.IsArchived, t.Status });
        b.HasIndex(t => t.MilestoneId);
        b.HasIndex(t => new { t.ColumnId, t.Position });
        b.HasIndex(t => t.DueDate);
        b.HasIndex(t => t.CompletedAt);
    }
}

public sealed class TaskAssigneeConfiguration : IEntityTypeConfiguration<TaskAssignee>
{
    public void Configure(EntityTypeBuilder<TaskAssignee> b)
    {
        b.ToTable("TaskAssignees");
        b.HasKey(a => new { a.TaskId, a.UserId });
        b.HasIndex(a => a.UserId);
        b.HasOne(a => a.Task).WithMany(t => t.Assignees).HasForeignKey(a => a.TaskId);
        b.HasOne(a => a.User).WithMany().HasForeignKey(a => a.UserId);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(a => a.AddedById);
        b.HasQueryFilter(a => a.Task!.DeletedAt == null);
    }
}

public sealed class TaskChecklistItemConfiguration : IEntityTypeConfiguration<TaskChecklistItem>
{
    public void Configure(EntityTypeBuilder<TaskChecklistItem> b)
    {
        b.ToTable("TaskChecklistItems", t => t.HasCheckConstraint("CK_TaskChecklistItems_Position", "[Position] >= 0"));
        b.HasKey(c => c.Id);
        b.Property(c => c.Title).HasMaxLength(300).IsRequired();
        b.HasOne(c => c.Task).WithMany(t => t.ChecklistItems).HasForeignKey(c => c.TaskId);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(c => c.CompletedById);
        b.HasIndex(c => new { c.TaskId, c.Position });
        b.HasQueryFilter(c => c.Task!.DeletedAt == null);
    }
}

public sealed class TaskCommentConfiguration : IEntityTypeConfiguration<TaskComment>
{
    public void Configure(EntityTypeBuilder<TaskComment> b)
    {
        b.ToTable("TaskComments");
        b.HasKey(c => c.Id);
        b.Property(c => c.Body).HasMaxLength(Lengths.Comment).IsRequired();
        b.HasOne(c => c.Task).WithMany().HasForeignKey(c => c.TaskId);
        b.HasOne(c => c.ParentComment).WithMany().HasForeignKey(c => c.ParentCommentId).IsRequired(false);
        b.HasOne(c => c.Author).WithMany().HasForeignKey(c => c.AuthorId);
        b.HasIndex(c => new { c.TaskId, c.CreatedAt });
        b.HasQueryFilter(c => c.Task!.DeletedAt == null);
    }
}

public sealed class TaskAttachmentConfiguration : IEntityTypeConfiguration<TaskAttachment>
{
    public void Configure(EntityTypeBuilder<TaskAttachment> b)
    {
        b.ToTable("TaskAttachments", t => t.HasCheckConstraint("CK_TaskAttachments_Size", "[Size] >= 0"));
        b.HasKey(a => a.Id);
        b.Property(a => a.StorageKey).HasMaxLength(Lengths.StorageKey).IsRequired();
        b.HasIndex(a => a.StorageKey).IsUnique();
        b.Property(a => a.OriginalName).HasMaxLength(Lengths.FileName).IsRequired();
        b.Property(a => a.ContentType).HasMaxLength(Lengths.ContentType).IsRequired();
        b.HasOne(a => a.Task).WithMany().HasForeignKey(a => a.TaskId);
        b.HasOne(a => a.Comment).WithMany().HasForeignKey(a => a.CommentId).IsRequired(false);
        b.HasOne(a => a.UploadedBy).WithMany().HasForeignKey(a => a.UploadedById);
        b.HasIndex(a => a.TaskId);
        b.HasIndex(a => a.CommentId);
        b.HasQueryFilter(a => a.Task!.DeletedAt == null);
    }
}

public sealed class TaskDependencyConfiguration : IEntityTypeConfiguration<TaskDependency>
{
    public void Configure(EntityTypeBuilder<TaskDependency> b)
    {
        b.ToTable("TaskDependencies", t => t.HasCheckConstraint("CK_TaskDependencies_NoSelf", "[TaskId] <> [DependsOnTaskId]"));
        b.HasKey(d => new { d.TaskId, d.DependsOnTaskId });
        b.HasOne(d => d.Task).WithMany().HasForeignKey(d => d.TaskId);
        b.HasOne(d => d.DependsOnTask).WithMany().HasForeignKey(d => d.DependsOnTaskId);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(d => d.CreatedById);
        b.HasIndex(d => d.DependsOnTaskId);
        b.HasQueryFilter(d => d.Task!.DeletedAt == null && d.DependsOnTask!.DeletedAt == null);
    }
}

public sealed class ProjectMilestoneConfiguration : IEntityTypeConfiguration<ProjectMilestone>
{
    public void Configure(EntityTypeBuilder<ProjectMilestone> b)
    {
        b.ToTable("ProjectMilestones");
        b.HasKey(m => m.Id);
        b.Property(m => m.Title).HasMaxLength(Lengths.Title).IsRequired();
        b.Property(m => m.Description).HasMaxLength(Lengths.Description);
        b.Property(m => m.Status).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.HasOne(m => m.Project).WithMany().HasForeignKey(m => m.ProjectId);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(m => m.CreatedById);
        b.HasIndex(m => new { m.ProjectId, m.DueDate });
    }
}

public sealed class ProjectLabelConfiguration : IEntityTypeConfiguration<ProjectLabel>
{
    public void Configure(EntityTypeBuilder<ProjectLabel> b)
    {
        b.ToTable("ProjectLabels");
        b.HasKey(l => l.Id);
        b.Property(l => l.Name).HasMaxLength(40).IsRequired();
        b.Property(l => l.Color).HasMaxLength(16).IsRequired();
        b.HasOne(l => l.Project).WithMany().HasForeignKey(l => l.ProjectId);
        b.HasIndex(l => new { l.ProjectId, l.Name }).IsUnique();
    }
}

public sealed class TaskLabelConfiguration : IEntityTypeConfiguration<TaskLabel>
{
    public void Configure(EntityTypeBuilder<TaskLabel> b)
    {
        b.ToTable("TaskLabels");
        b.HasKey(tl => new { tl.TaskId, tl.LabelId });
        b.HasOne(tl => tl.Task).WithMany(t => t.Labels).HasForeignKey(tl => tl.TaskId);
        b.HasOne(tl => tl.Label).WithMany().HasForeignKey(tl => tl.LabelId);
        b.HasQueryFilter(tl => tl.Task!.DeletedAt == null);
    }
}

public sealed class TaskTemplateConfiguration : IEntityTypeConfiguration<TaskTemplate>
{
    public void Configure(EntityTypeBuilder<TaskTemplate> b)
    {
        b.ToTable("TaskTemplates");
        b.HasKey(t => t.Id);
        b.Property(t => t.Name).HasMaxLength(100).IsRequired();
        b.Property(t => t.Title).HasMaxLength(Lengths.Title).IsRequired();
        b.Property(t => t.Description).HasMaxLength(Lengths.Description * 2);
        b.Property(t => t.DefaultPriority).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.Property(t => t.ChecklistJson).HasMaxLength(Lengths.Description);
        b.HasOne(t => t.Workspace).WithMany().HasForeignKey(t => t.WorkspaceId);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(t => t.CreatedById);
        b.HasIndex(t => new { t.WorkspaceId, t.Name });
    }
}
