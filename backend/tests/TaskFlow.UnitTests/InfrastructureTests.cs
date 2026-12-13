using System.ComponentModel.DataAnnotations;
using System.Text;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Extensions;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Infrastructure.Storage;
using TaskFlow.Api.Features.Auth;
using TaskFlow.Api.Features.Users;
using TaskFlow.Api.Features.Deliverables;
using TaskFlow.Api.Features.Reports;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.TimeTracking;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.UnitTests;

public class SecureTokenAndTextTests
{
    [Fact]
    public void Tokens_are_random_url_safe_and_hash_deterministically()
    {
        var a = SecureTokens.Create();
        var b = SecureTokens.Create();
        Assert.NotEqual(a, b);
        Assert.True(SecureTokens.LooksValid(a));
        Assert.Equal(64, SecureTokens.Hash(a).Length);
        Assert.Equal(SecureTokens.Hash(a), SecureTokens.Hash(a));
        Assert.NotEqual(a, SecureTokens.Hash(a));   // never store the raw token
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("short")]
    [InlineData("../../../../etc/passwd-aaaaaaaaaaaaaaa")]
    [InlineData("abc def ghi jkl mno pqr stu")]
    public void Malformed_tokens_are_rejected_before_db_lookup(string? token) => Assert.False(SecureTokens.LooksValid(token));

    [Theory]
    [InlineData("Nile Coffee Co.", "nile-coffee-co")]
    [InlineData("  Café   Déjà Vu  ", "cafe-deja-vu")]
    [InlineData("!!!", "workspace")]
    public void Slugify(string input, string expected) => Assert.Equal(expected, TextNormalizer.Slugify(input));

    [Fact]
    public void Masked_email_hides_local_part() => Assert.Equal("j***@example.com", TextNormalizer.MaskEmail("john.doe@example.com"));

    [Theory]
    [InlineData("Request.FullName", "fullName")]
    [InlineData("$.confirmPassword", "confirmPassword")]
    [InlineData("Columns[0].TaskIds", "columns[0].taskIds")]
    [InlineData("", "body")]
    public void Validation_keys_are_camel_cased(string key, string expected) => Assert.Equal(expected, ServiceCollectionExtensions.CamelCaseKey(key));
}

public class FileSafetyTests
{
    private static IFormFile File(string name, byte[] content) =>
        new FormFile(new MemoryStream(content), 0, content.Length, "file", name);

    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0x0D];

    [Fact]
    public async Task Valid_png_passes_and_uses_server_side_content_type()
    {
        var result = await FileValidator.ValidateAsync(File("logo.PNG", Png), FileCategory.Avatar, 1024, default);
        Assert.Equal(".png", result.Extension);
        Assert.Equal("image/png", result.ContentType);
    }

    [Fact]
    public async Task Extension_spoofing_is_rejected()
    {
        var ex = await Assert.ThrowsAsync<ValidationAppException>(() =>
            FileValidator.ValidateAsync(File("invoice.pdf", Encoding.ASCII.GetBytes("MZ-not-a-pdf")), FileCategory.TaskAttachment, 1024, default));
        Assert.Contains("file", ex.Errors!.Keys);
    }

    [Fact]
    public async Task Executables_are_not_allowed() =>
        await Assert.ThrowsAsync<ValidationAppException>(() =>
            FileValidator.ValidateAsync(File("run.exe", [0x4D, 0x5A, 0x90, 0]), FileCategory.TaskAttachment, 1024, default));

    [Fact]
    public async Task Documents_are_not_allowed_as_avatars() =>
        await Assert.ThrowsAsync<ValidationAppException>(() =>
            FileValidator.ValidateAsync(File("cv.pdf", Encoding.ASCII.GetBytes("%PDF-1.7")), FileCategory.Avatar, 1024, default));

    [Fact]
    public async Task Oversized_and_empty_files_are_rejected()
    {
        await Assert.ThrowsAsync<ValidationAppException>(() => FileValidator.ValidateAsync(File("a.png", Png), FileCategory.Avatar, 4, default));
        await Assert.ThrowsAsync<ValidationAppException>(() => FileValidator.ValidateAsync(File("a.txt", []), FileCategory.TaskAttachment, 1024, default));
    }

    [Theory]
    [InlineData("../../etc/passwd.txt", "passwd.txt")]
    [InlineData("..\\..\\windows\\system.ini", "system.ini")]
    [InlineData("re<po>rt?.txt", "report.txt")]
    [InlineData("..", "file")]
    public void File_names_are_sanitized(string input, string expected) => Assert.Equal(expected, FileValidator.SanitizeFileName(input));

    [Theory]
    [InlineData("../secrets.txt")]
    [InlineData("avatar/../../x")]
    [InlineData("/etc/passwd")]
    [InlineData("avatar\\x.png")]
    [InlineData("")]
    public void Storage_keys_cannot_escape_the_root(string key)
    {
        var root = Path.Combine(Path.GetTempPath(), "tf-unit-" + Guid.NewGuid().ToString("N"));
        var service = new LocalFileStorageService(Options.Create(new FileStorageSettings { RootPath = root }), new FakeEnv(), NullLogger<LocalFileStorageService>.Instance);
        Assert.Throws<ValidationAppException>(() => service.ResolveSafePath(key));
    }

    [Fact]
    public async Task Round_trip_save_open_delete()
    {
        var root = Path.Combine(Path.GetTempPath(), "tf-unit-" + Guid.NewGuid().ToString("N"));
        var service = new LocalFileStorageService(Options.Create(new FileStorageSettings { RootPath = root }), new FakeEnv(), NullLogger<LocalFileStorageService>.Instance);
        var stored = await service.SaveAsync(File("../../notes.txt", Encoding.UTF8.GetBytes("hello")), FileCategory.TaskAttachment, default);
        Assert.Equal("notes.txt", stored.OriginalName);
        Assert.DoesNotContain("notes", stored.StorageKey);          // random key, never the client name
        await using (var s = await service.OpenReadAsync(stored.StorageKey, default))
        using (var reader = new StreamReader(s)) Assert.Equal("hello", await reader.ReadToEndAsync());
        await service.DeleteAsync(stored.StorageKey, default);
        await Assert.ThrowsAsync<NotFoundException>(() => service.OpenReadAsync(stored.StorageKey, default));
    }

    private sealed class FakeEnv : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Testing";
        public string ApplicationName { get; set; } = "TaskFlow.UnitTests";
        public string ContentRootPath { get; set; } = Path.GetTempPath();
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}

public class DtoValidationTests
{
    private static List<ValidationResult> Validate(object model)
    {
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(model, new ValidationContext(model), results, validateAllProperties: true);
        return results;
    }

    [Theory]
    [InlineData("", true)]                  // empty string clears the phone number
    [InlineData("+20 100 123 4567", true)]
    [InlineData("0100-123-4567", true)]
    [InlineData("(02) 2555 1234", false)]   // must start with a digit or +
    [InlineData("abc", false)]
    [InlineData("12", false)]
    public void Profile_phone_accepts_numbers_and_empty_but_not_text(string phone, bool valid)
    {
        var errors = Validate(new UpdateProfileRequest { PhoneNumber = phone });
        Assert.Equal(valid, errors.Count == 0);
    }

    [Fact]
    public void Register_requires_matching_passwords_and_valid_email()
    {
        var errors = Validate(new RegisterRequest { FullName = "A", Email = "nope", Password = "Passw0rd!", ConfirmPassword = "different" });
        var members = errors.SelectMany(e => e.MemberNames).ToHashSet();
        Assert.Contains(nameof(RegisterRequest.Email), members);
        Assert.Contains(nameof(RegisterRequest.ConfirmPassword), members);
        Assert.Contains(nameof(RegisterRequest.FullName), members);
    }

    [Fact]
    public void Workspace_currency_and_timezone_are_validated()
    {
        // Attribute errors short-circuit IValidatableObject, so each rule is checked on its own.
        Assert.Contains(Validate(new CreateWorkspaceRequest { Name = "Studio", Currency = "egp" }),
            r => r.MemberNames.Contains(nameof(CreateWorkspaceRequest.Currency)));
        Assert.Contains(Validate(new CreateWorkspaceRequest { Name = "Studio", TimeZone = "Mars/Olympus" }),
            r => r.MemberNames.Contains(nameof(CreateWorkspaceRequest.TimeZone)));
        Assert.Empty(Validate(new CreateWorkspaceRequest { Name = "Studio", Currency = "EGP", TimeZone = "Africa/Cairo" }));
    }

    [Fact]
    public void Task_due_date_cannot_precede_start() =>
        Assert.Contains(Validate(new CreateTaskRequest { Title = "x", StartDate = new DateOnly(2026, 5, 2), DueDate = new DateOnly(2026, 5, 1) }),
            r => r.MemberNames.Contains(nameof(CreateTaskRequest.DueDate)));

    [Fact]
    public void Time_entry_end_must_follow_start()
    {
        var start = DateTime.UtcNow.AddHours(-2);
        Assert.NotEmpty(Validate(new CreateTimeEntryRequest { ProjectId = Guid.NewGuid(), StartedAt = start, EndedAt = start.AddMinutes(-1) }));
        Assert.Empty(Validate(new CreateTimeEntryRequest { ProjectId = Guid.NewGuid(), StartedAt = start, EndedAt = start.AddMinutes(30) }));
    }

    [Fact]
    public void Requesting_changes_requires_a_comment()
    {
        Assert.NotEmpty(Validate(new CreateReviewRequest { VersionId = Guid.NewGuid(), Decision = ReviewDecision.ChangesRequested }));
        Assert.Empty(Validate(new CreateReviewRequest { VersionId = Guid.NewGuid(), Decision = ReviewDecision.Approved }));
    }

    [Fact]
    public void Timesheet_range_is_bounded()
    {
        Assert.NotEmpty(Validate(new TimesheetQuery { From = new DateOnly(2026, 1, 1), To = new DateOnly(2026, 12, 31) }));
        Assert.NotEmpty(Validate(new TimesheetQuery { From = new DateOnly(2026, 1, 10), To = new DateOnly(2026, 1, 1) }));
        Assert.Empty(Validate(new TimesheetQuery { From = new DateOnly(2026, 1, 1), To = new DateOnly(2026, 1, 7), TimeZone = "Africa/Cairo" }));
    }

    [Fact]
    public void Invitations_require_a_role() =>
        Assert.NotEmpty(Validate(new CreateInvitationRequest { Email = "a@b.co" }));
}

public class ReportHelperTests
{
    [Theory]
    [InlineData("plain", "plain")]
    [InlineData("a,b", "\"a,b\"")]
    [InlineData("say \"hi\"", "\"say \"\"hi\"\"\"")]
    [InlineData("=HYPERLINK(\"x\")", "\"'=HYPERLINK(\"\"x\"\")\"")]
    [InlineData("+1", "'+1")]
    [InlineData(null, "")]
    public void Csv_escaping_and_formula_neutralisation(string? input, string expected) => Assert.Equal(expected, ReportService.Csv(input));

    [Fact]
    public void Daily_chart_is_zero_filled_with_aligned_series()
    {
        var chart = ReportService.DailyChart(new DateOnly(2026, 3, 1), new DateOnly(2026, 3, 3),
            [("Done", new Dictionary<DateOnly, double> { [new DateOnly(2026, 3, 2)] = 4 })]);
        Assert.Equal(new[] { "2026-03-01", "2026-03-02", "2026-03-03" }, chart.Labels);
        Assert.Equal(new[] { 0d, 4d, 0d }, chart.Series.Single().Data);
    }

    [Fact]
    public void Hours_are_rounded_to_two_decimals() => Assert.Equal(1.51, ReportService.Hours(5436));

    [Fact]
    public void Overdue_ignores_completed_and_cancelled()
    {
        var today = new DateOnly(2026, 6, 10);
        Assert.True(TaskProjections.IsOverdue(new DateOnly(2026, 6, 9), TaskItemStatus.InProgress, today));
        Assert.False(TaskProjections.IsOverdue(new DateOnly(2026, 6, 9), TaskItemStatus.Done, today));
        Assert.False(TaskProjections.IsOverdue(new DateOnly(2026, 6, 9), TaskItemStatus.Cancelled, today));
        Assert.False(TaskProjections.IsOverdue(today, TaskItemStatus.Todo, today));
        Assert.False(TaskProjections.IsOverdue(null, TaskItemStatus.Todo, today));
    }
}
