using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Data;
using TaskFlow.Api.Infrastructure.Email;

namespace TaskFlow.IntegrationTests.Infrastructure;

/// <summary>
/// Boots the real API (all middleware, Identity cookies, CSRF, authorization) in-process.
/// Database: SQL Server when <c>TASKFLOW_TEST_SQLSERVER</c> holds a connection string (a unique database is created and
/// migrated per factory, then dropped); otherwise a file-based SQLite database created from the EF model.
/// SQLite runs are a relational approximation and are reported as such in docs/TEST_RESULTS.md.
/// </summary>
public sealed class TaskFlowApiFactory : WebApplicationFactory<Program>
{
    private readonly string _sqlitePath = Path.Combine(Path.GetTempPath(), $"taskflow-it-{Guid.NewGuid():N}.db");
    private readonly string? _sqlServerConnection;

    public string StorageRoot { get; } = Path.Combine(Path.GetTempPath(), $"taskflow-it-files-{Guid.NewGuid():N}");
    public bool UsesSqlServer => _sqlServerConnection is not null;

    public TaskFlowApiFactory()
    {
        var baseConnection = Environment.GetEnvironmentVariable("TASKFLOW_TEST_SQLSERVER");
        if (!string.IsNullOrWhiteSpace(baseConnection))
        {
            var csb = new Microsoft.Data.SqlClient.SqlConnectionStringBuilder(baseConnection)
            {
                InitialCatalog = $"TaskFlow_IT_{Guid.NewGuid():N}"
            };
            _sqlServerConnection = csb.ConnectionString;
        }
        ClientOptions.BaseAddress = new Uri("https://localhost"); // Secure cookies are sent over https
        ClientOptions.AllowAutoRedirect = false;
        ClientOptions.HandleCookies = true;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("Seed:Enabled", "false");
        builder.UseSetting("Database:ApplyMigrationsOnStartup", "false");
        builder.UseSetting("Email:Mode", "DevelopmentSink");

        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<DbContextOptions<TaskFlowDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<TaskFlowDbContext>>();
            services.AddDbContext<TaskFlowDbContext>(o =>
            {
                if (_sqlServerConnection is not null) o.UseSqlServer(_sqlServerConnection);
                else o.UseSqlite($"Data Source={_sqlitePath};Default Timeout=30;Pooling=False");
            });

            // Never send real mail from tests; messages are captured in InMemoryEmailOutbox.
            services.RemoveAll<IEmailService>();
            services.RemoveAll<IEmailTransport>();
            services.AddSingleton<DevelopmentEmailSink>();
            services.AddSingleton<IEmailService>(sp => sp.GetRequiredService<DevelopmentEmailSink>());
            services.AddSingleton<IEmailTransport>(sp => sp.GetRequiredService<DevelopmentEmailSink>());
            services.Configure<EmailSettings>(o => o.DevSinkDirectory = null);
            services.Configure<FileStorageSettings>(o => o.RootPath = StorageRoot);
            services.Configure<SecuritySettings>(o =>
            {
                o.AuthRequestsPerMinute = 100_000;
                o.AuthAccountRequestsPerMinute = 100_000;
                o.GlobalRequestsPerMinute = 100_000;
                o.CheckBreachedPasswords = false;
                o.ProgressiveDelayEnabled = false;
            });
        });
    }

    protected override IHost CreateHost(IHostBuilder builder)
    {
        var host = base.CreateHost(builder);
        using var scope = host.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<TaskFlowDbContext>();
        // SQL Server: apply the real migrations when they exist (EnsureCreated otherwise). SQLite: build from the model.
        if (UsesSqlServer && db.Database.GetMigrations().Any()) db.Database.Migrate();
        else db.Database.EnsureCreated();
        return host;
    }

    public InMemoryEmailOutbox Outbox => Services.GetRequiredService<InMemoryEmailOutbox>();

    public async Task<T> WithDbAsync<T>(Func<TaskFlowDbContext, Task<T>> work)
    {
        using var scope = Services.CreateScope();
        return await work(scope.ServiceProvider.GetRequiredService<TaskFlowDbContext>());
    }

    public async Task WithDbAsync(Func<TaskFlowDbContext, Task> work)
    {
        using var scope = Services.CreateScope();
        await work(scope.ServiceProvider.GetRequiredService<TaskFlowDbContext>());
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing && UsesSqlServer)
        {
            try
            {
                using var scope = Services.CreateScope();
                scope.ServiceProvider.GetRequiredService<TaskFlowDbContext>().Database.EnsureDeleted();
            }
            catch { /* best effort cleanup */ }
        }
        base.Dispose(disposing);
        try { if (File.Exists(_sqlitePath)) File.Delete(_sqlitePath); } catch { }
        try { if (Directory.Exists(StorageRoot)) Directory.Delete(StorageRoot, true); } catch { }
    }
}
