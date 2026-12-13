using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Users;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Data.Configurations;

internal static class Lengths
{
    public const int Name = 100;
    public const int Title = 200;
    public const int Description = 4000;
    public const int Email = 256;
    public const int TimeZone = 64;
    public const int Currency = 3;
    public const int Slug = 120;
    public const int StorageKey = 300;
    public const int FileName = 255;
    public const int ContentType = 100;
    public const int Enum = 32;
    public const int TokenHash = 64;
    public const int Comment = 5000;
}

public sealed class ApplicationUserConfiguration : IEntityTypeConfiguration<ApplicationUser>
{
    public void Configure(EntityTypeBuilder<ApplicationUser> b)
    {
        b.Property(u => u.FullName).HasMaxLength(ApplicationUser.FullNameMaxLength).IsRequired();
        b.Property(u => u.JobTitle).HasMaxLength(Lengths.Name);
        b.Property(u => u.AvatarStorageKey).HasMaxLength(Lengths.StorageKey);
        b.Property(u => u.AvatarContentType).HasMaxLength(Lengths.ContentType);
        b.HasIndex(u => u.FullName);
    }
}

public sealed class UserPreferenceConfiguration : IEntityTypeConfiguration<UserPreference>
{
    public void Configure(EntityTypeBuilder<UserPreference> b)
    {
        b.ToTable("UserPreferences");
        b.HasKey(p => p.Id);
        b.HasIndex(p => p.UserId).IsUnique();
        b.HasOne<ApplicationUser>().WithOne().HasForeignKey<UserPreference>(p => p.UserId);
        b.Property(p => p.TimeZone).HasMaxLength(Lengths.TimeZone).IsRequired();
        b.Property(p => p.Currency).HasMaxLength(Lengths.Currency).IsFixedLength().IsRequired();
        b.Property(p => p.Language).HasMaxLength(10).IsRequired();
        b.Property(p => p.Theme).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.Property(p => p.WeekStartsOn).HasConversion<string>().HasMaxLength(Lengths.Enum);
    }
}

public sealed class WorkspaceConfiguration : IEntityTypeConfiguration<Workspace>
{
    public void Configure(EntityTypeBuilder<Workspace> b)
    {
        b.ToTable("Workspaces");
        b.HasKey(w => w.Id);
        b.Property(w => w.Name).HasMaxLength(Lengths.Name).IsRequired();
        b.Property(w => w.Slug).HasMaxLength(Lengths.Slug).IsRequired();
        b.HasIndex(w => w.Slug).IsUnique();
        b.Property(w => w.Type).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.Property(w => w.Description).HasMaxLength(Lengths.Description);
        b.Property(w => w.IconStorageKey).HasMaxLength(Lengths.StorageKey);
        b.Property(w => w.IconContentType).HasMaxLength(Lengths.ContentType);
        b.Property(w => w.TimeZone).HasMaxLength(Lengths.TimeZone).IsRequired();
        b.Property(w => w.Currency).HasMaxLength(Lengths.Currency).IsFixedLength().IsRequired();
        b.HasOne(w => w.Owner).WithMany().HasForeignKey(w => w.OwnerId);
        b.HasIndex(w => w.OwnerId);
        b.HasIndex(w => w.IsArchived);
    }
}

public sealed class WorkspaceMemberConfiguration : IEntityTypeConfiguration<WorkspaceMember>
{
    public void Configure(EntityTypeBuilder<WorkspaceMember> b)
    {
        b.ToTable("WorkspaceMembers");
        b.HasKey(m => m.Id);
        b.HasIndex(m => new { m.WorkspaceId, m.UserId }).IsUnique();
        b.HasIndex(m => m.UserId);
        b.Property(m => m.Role).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.HasOne(m => m.Workspace).WithMany(w => w.Members).HasForeignKey(m => m.WorkspaceId);
        b.HasOne(m => m.User).WithMany().HasForeignKey(m => m.UserId);
    }
}

public sealed class WorkspaceInvitationConfiguration : IEntityTypeConfiguration<WorkspaceInvitation>
{
    public void Configure(EntityTypeBuilder<WorkspaceInvitation> b)
    {
        b.ToTable("WorkspaceInvitations");
        b.HasKey(i => i.Id);
        b.Property(i => i.Email).HasMaxLength(Lengths.Email).IsRequired();
        b.Property(i => i.EmailNormalized).HasMaxLength(Lengths.Email).IsRequired();
        b.Property(i => i.TokenHash).HasMaxLength(Lengths.TokenHash).IsFixedLength().IsRequired();
        b.HasIndex(i => i.TokenHash).IsUnique();
        b.Property(i => i.Role).HasConversion<string>().HasMaxLength(Lengths.Enum);
        // Status stored as int so the filtered index below is provider-neutral.
        b.Property(i => i.Status).HasConversion<int>();
        // At most one PENDING invitation per (workspace, email).
        b.HasIndex(i => new { i.WorkspaceId, i.EmailNormalized }).IsUnique().HasFilter("[Status] = 0")
            .HasDatabaseName("UX_WorkspaceInvitations_Pending");
        b.HasIndex(i => i.EmailNormalized);
        b.HasOne(i => i.Workspace).WithMany().HasForeignKey(i => i.WorkspaceId);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(i => i.InvitedById);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(i => i.AcceptedById);
    }
}
