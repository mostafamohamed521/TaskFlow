using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Clients;
using TaskFlow.Api.Features.Deliverables;
using TaskFlow.Api.Features.Notifications;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Data.Configurations;

public sealed class ClientConfiguration : IEntityTypeConfiguration<Client>
{
    public void Configure(EntityTypeBuilder<Client> b)
    {
        b.ToTable("Clients");
        b.HasKey(c => c.Id);
        b.HasAlternateKey(c => new { c.Id, c.WorkspaceId });
        b.Property(c => c.DisplayName).HasMaxLength(Lengths.Title).IsRequired();
        b.Property(c => c.CompanyName).HasMaxLength(Lengths.Title);
        b.Property(c => c.ContactEmail).HasMaxLength(Lengths.Email);
        b.Property(c => c.ContactEmailNormalized).HasMaxLength(Lengths.Email);
        b.Property(c => c.Phone).HasMaxLength(40);
        b.Property(c => c.Notes).HasMaxLength(Lengths.Description);
        b.Property(c => c.Status).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.HasOne(c => c.Workspace).WithMany().HasForeignKey(c => c.WorkspaceId);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(c => c.CreatedById);
        b.HasIndex(c => new { c.WorkspaceId, c.Status, c.DisplayName });
        b.HasIndex(c => new { c.WorkspaceId, c.ContactEmailNormalized });
    }
}

public sealed class ClientContactConfiguration : IEntityTypeConfiguration<ClientContact>
{
    public void Configure(EntityTypeBuilder<ClientContact> b)
    {
        b.ToTable("ClientContacts");
        b.HasKey(c => c.Id);
        b.Property(c => c.FullName).HasMaxLength(Lengths.Name).IsRequired();
        b.Property(c => c.Email).HasMaxLength(Lengths.Email);
        b.Property(c => c.Phone).HasMaxLength(40);
        b.Property(c => c.Title).HasMaxLength(Lengths.Name);
        b.HasOne(c => c.Client).WithMany(c => c.Contacts).HasForeignKey(c => c.ClientId);
        b.HasIndex(c => c.ClientId);
    }
}

public sealed class ClientUserConfiguration : IEntityTypeConfiguration<ClientUser>
{
    public void Configure(EntityTypeBuilder<ClientUser> b)
    {
        b.ToTable("ClientUsers");
        b.HasKey(c => new { c.ClientId, c.UserId });
        b.HasIndex(c => c.UserId);
        b.HasOne(c => c.Client).WithMany().HasForeignKey(c => c.ClientId);
        b.HasOne(c => c.User).WithMany().HasForeignKey(c => c.UserId);
    }
}

public sealed class ClientProjectAccessConfiguration : IEntityTypeConfiguration<ClientProjectAccess>
{
    public void Configure(EntityTypeBuilder<ClientProjectAccess> b)
    {
        b.ToTable("ClientProjectAccesses");
        b.HasKey(a => a.Id);
        b.Property(a => a.Status).HasConversion<int>();
        // Composite FKs: the client and the project must belong to the same workspace (DB-enforced).
        b.HasOne(a => a.Client).WithMany()
            .HasForeignKey(a => new { a.ClientId, a.WorkspaceId })
            .HasPrincipalKey(c => new { c.Id, c.WorkspaceId });
        b.HasOne(a => a.Project).WithMany()
            .HasForeignKey(a => new { a.ProjectId, a.WorkspaceId })
            .HasPrincipalKey(p => new { p.Id, p.WorkspaceId });
        b.HasOne<Workspace>().WithMany().HasForeignKey(a => a.WorkspaceId);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(a => a.GrantedById);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(a => a.RevokedById);
        // Only one ACTIVE grant per client/project.
        b.HasIndex(a => new { a.ClientId, a.ProjectId }).IsUnique().HasFilter("[Status] = 0")
            .HasDatabaseName("UX_ClientProjectAccesses_Active");
        b.HasIndex(a => a.ProjectId);
    }
}

public sealed class ClientInvitationConfiguration : IEntityTypeConfiguration<ClientInvitation>
{
    public void Configure(EntityTypeBuilder<ClientInvitation> b)
    {
        b.ToTable("ClientInvitations");
        b.HasKey(i => i.Id);
        b.Property(i => i.Email).HasMaxLength(Lengths.Email).IsRequired();
        b.Property(i => i.EmailNormalized).HasMaxLength(Lengths.Email).IsRequired();
        b.Property(i => i.TokenHash).HasMaxLength(Lengths.TokenHash).IsFixedLength().IsRequired();
        b.HasIndex(i => i.TokenHash).IsUnique();
        b.Property(i => i.Status).HasConversion<int>();
        b.HasIndex(i => new { i.ClientId, i.EmailNormalized }).IsUnique().HasFilter("[Status] = 0")
            .HasDatabaseName("UX_ClientInvitations_Pending");
        b.HasOne(i => i.Client).WithMany().HasForeignKey(i => i.ClientId);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(i => i.InvitedById);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(i => i.AcceptedById);
    }
}

public sealed class DeliverableConfiguration : IEntityTypeConfiguration<Deliverable>
{
    public void Configure(EntityTypeBuilder<Deliverable> b)
    {
        b.ToTable("Deliverables");
        b.HasKey(d => d.Id);
        b.Property(d => d.Title).HasMaxLength(Lengths.Title).IsRequired();
        b.Property(d => d.Description).HasMaxLength(Lengths.Description);
        b.Property(d => d.Status).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.HasOne(d => d.Project).WithMany().HasForeignKey(d => d.ProjectId);
        b.HasOne(d => d.CreatedBy).WithMany().HasForeignKey(d => d.CreatedById);
        b.HasOne(d => d.PublishedVersion).WithMany().HasForeignKey(d => d.PublishedVersionId).IsRequired(false);
        b.HasIndex(d => new { d.ProjectId, d.Status });
    }
}

public sealed class DeliverableVersionConfiguration : IEntityTypeConfiguration<DeliverableVersion>
{
    public void Configure(EntityTypeBuilder<DeliverableVersion> b)
    {
        b.ToTable("DeliverableVersions", t =>
        {
            t.HasCheckConstraint("CK_DeliverableVersions_Number", "[VersionNumber] >= 1");
            t.HasCheckConstraint("CK_DeliverableVersions_Size", "[Size] >= 0");
        });
        b.HasKey(v => v.Id);
        b.HasIndex(v => new { v.DeliverableId, v.VersionNumber }).IsUnique();
        b.Property(v => v.StorageKey).HasMaxLength(Lengths.StorageKey).IsRequired();
        b.HasIndex(v => v.StorageKey).IsUnique();
        b.Property(v => v.OriginalName).HasMaxLength(Lengths.FileName).IsRequired();
        b.Property(v => v.ContentType).HasMaxLength(Lengths.ContentType).IsRequired();
        b.Property(v => v.Notes).HasMaxLength(2000);
        b.HasOne(v => v.Deliverable).WithMany(d => d.Versions).HasForeignKey(v => v.DeliverableId);
        b.HasOne(v => v.UploadedBy).WithMany().HasForeignKey(v => v.UploadedById);
    }
}

public sealed class DeliverableReviewConfiguration : IEntityTypeConfiguration<DeliverableReview>
{
    public void Configure(EntityTypeBuilder<DeliverableReview> b)
    {
        b.ToTable("DeliverableReviews");
        b.HasKey(r => r.Id);
        b.Property(r => r.Decision).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.Property(r => r.Comment).HasMaxLength(Lengths.Comment);
        b.HasOne(r => r.Deliverable).WithMany().HasForeignKey(r => r.DeliverableId);
        b.HasOne(r => r.DeliverableVersion).WithMany().HasForeignKey(r => r.DeliverableVersionId);
        b.HasOne(r => r.Reviewer).WithMany().HasForeignKey(r => r.ReviewerUserId);
        b.HasOne<Client>().WithMany().HasForeignKey(r => r.ClientId).IsRequired(false);
        // One decision per reviewer per version (repeat review => 409).
        b.HasIndex(r => new { r.DeliverableVersionId, r.ReviewerUserId }).IsUnique();
        b.HasIndex(r => new { r.DeliverableId, r.CreatedAt });
    }
}

public sealed class ChangeRequestConfiguration : IEntityTypeConfiguration<ChangeRequest>
{
    public void Configure(EntityTypeBuilder<ChangeRequest> b)
    {
        b.ToTable("ChangeRequests");
        b.HasKey(c => c.Id);
        b.Property(c => c.Title).HasMaxLength(Lengths.Title).IsRequired();
        b.Property(c => c.Priority).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.Property(c => c.Description).HasMaxLength(Lengths.Comment).IsRequired();
        b.Property(c => c.ResolutionNote).HasMaxLength(2000);
        b.Property(c => c.Status).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.HasOne(c => c.Deliverable).WithMany().HasForeignKey(c => c.DeliverableId);
        b.HasOne<DeliverableVersion>().WithMany().HasForeignKey(c => c.DeliverableVersionId).IsRequired(false);
        b.HasOne<DeliverableReview>().WithMany().HasForeignKey(c => c.ReviewId).IsRequired(false);
        b.HasOne(c => c.OpenedBy).WithMany().HasForeignKey(c => c.OpenedById);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(c => c.ResolvedById);
        b.HasOne<Client>().WithMany().HasForeignKey(c => c.ClientId).IsRequired(false);
        b.HasIndex(c => new { c.DeliverableId, c.Status });
    }
}

public sealed class DeliverableCommentConfiguration : IEntityTypeConfiguration<DeliverableComment>
{
    public void Configure(EntityTypeBuilder<DeliverableComment> b)
    {
        b.ToTable("DeliverableComments");
        b.HasKey(c => c.Id);
        b.Property(c => c.Body).HasMaxLength(Lengths.Comment).IsRequired();
        b.HasOne(c => c.Deliverable).WithMany().HasForeignKey(c => c.DeliverableId);
        b.HasOne(c => c.Author).WithMany().HasForeignKey(c => c.AuthorId);
        b.HasIndex(c => new { c.DeliverableId, c.CreatedAt });
    }
}

public sealed class NotificationConfiguration : IEntityTypeConfiguration<Notification>
{
    public void Configure(EntityTypeBuilder<Notification> b)
    {
        b.ToTable("Notifications");
        b.HasKey(n => n.Id);
        b.Property(n => n.Type).HasConversion<string>().HasMaxLength(40);
        b.Property(n => n.Title).HasMaxLength(Lengths.Title).IsRequired();
        b.Property(n => n.Body).HasMaxLength(1000).IsRequired();
        b.Property(n => n.ResourceType).HasMaxLength(40);
        b.HasOne(n => n.User).WithMany().HasForeignKey(n => n.UserId);
        b.HasIndex(n => new { n.UserId, n.IsRead, n.CreatedAt });
    }
}
