using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TaskFlow.Api.Features.Calendar;
using TaskFlow.Api.Features.TimeTracking;

namespace TaskFlow.Api.Data.Configurations;

public sealed class TimeEntryConfiguration : IEntityTypeConfiguration<TimeEntry>
{
    public void Configure(EntityTypeBuilder<TimeEntry> b)
    {
        b.ToTable("TimeEntries", t =>
        {
            t.HasCheckConstraint("CK_TimeEntries_Duration", "[DurationSeconds] >= 0");
            t.HasCheckConstraint("CK_TimeEntries_Range", "[EndedAt] >= [StartedAt]");
        });
        b.HasKey(e => e.Id);
        b.Property(e => e.Description).HasMaxLength(1000);
        b.Property(e => e.Source).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.HasOne(e => e.User).WithMany().HasForeignKey(e => e.UserId);
        b.HasOne(e => e.Project).WithMany().HasForeignKey(e => e.ProjectId);
        b.HasOne(e => e.Task).WithMany().HasForeignKey(e => e.TaskId).IsRequired(false);
        b.HasIndex(e => new { e.UserId, e.StartedAt });
        b.HasIndex(e => new { e.ProjectId, e.StartedAt });
        b.HasIndex(e => e.TaskId);
    }
}

public sealed class TimerStateConfiguration : IEntityTypeConfiguration<TimerState>
{
    public void Configure(EntityTypeBuilder<TimerState> b)
    {
        b.ToTable("TimerStates", t => t.HasCheckConstraint("CK_TimerStates_Accumulated", "[AccumulatedSeconds] >= 0"));
        // PK = UserId => a second concurrent "start" fails with a key violation (mapped to 409).
        b.HasKey(t => t.UserId);
        b.Property(t => t.Description).HasMaxLength(1000);
        b.Property(t => t.Status).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.HasOne(t => t.User).WithMany().HasForeignKey(t => t.UserId);
        b.HasOne(t => t.Project).WithMany().HasForeignKey(t => t.ProjectId);
        b.HasOne(t => t.Task).WithMany().HasForeignKey(t => t.TaskId).IsRequired(false);
    }
}

public sealed class CalendarEventConfiguration : IEntityTypeConfiguration<CalendarEvent>
{
    public void Configure(EntityTypeBuilder<CalendarEvent> b)
    {
        b.ToTable("CalendarEvents", t => t.HasCheckConstraint("CK_CalendarEvents_Range", "[EndAt] >= [StartAt]"));
        b.HasKey(e => e.Id);
        b.Property(e => e.Title).HasMaxLength(Lengths.Title).IsRequired();
        b.Property(e => e.Description).HasMaxLength(Lengths.Description);
        b.Property(e => e.Location).HasMaxLength(300);
        b.Property(e => e.Visibility).HasConversion<string>().HasMaxLength(Lengths.Enum);
        b.HasOne(e => e.Workspace).WithMany().HasForeignKey(e => e.WorkspaceId);
        b.HasOne(e => e.Project).WithMany().HasForeignKey(e => e.ProjectId).IsRequired(false);
        b.HasOne(e => e.CreatedBy).WithMany().HasForeignKey(e => e.CreatedById);
        b.HasIndex(e => new { e.WorkspaceId, e.StartAt, e.EndAt });
        b.HasIndex(e => e.ProjectId);
    }
}
