using Microsoft.AspNetCore.Http.Json;
using TaskFlow.Api.Common.Extensions;

var builder = WebApplication.CreateBuilder(args);

// ---------- logging: structured JSON outside development, scopes carry the correlation id
builder.Logging.ClearProviders();
if (builder.Environment.IsDevelopment())
    builder.Logging.AddSimpleConsole(o => { o.IncludeScopes = true; o.SingleLine = true; o.TimestampFormat = "HH:mm:ss "; });
else
    builder.Logging.AddJsonConsole(o => { o.IncludeScopes = true; o.UseUtcTimestamp = true; });

// ---------- request size limits (uploads are additionally limited per endpoint)
builder.WebHost.ConfigureKestrel(k => k.Limits.MaxRequestBodySize = 25 * 1024 * 1024);
builder.Services.Configure<Microsoft.AspNetCore.Http.Features.FormOptions>(o =>
{
    o.MultipartBodyLengthLimit = 25 * 1024 * 1024;
    o.ValueCountLimit = 64;
});

// ---------- services (each group lives in Common/Extensions/ServiceCollectionExtensions.cs)
builder.Services
    .AddTaskFlowOptions(builder.Configuration, builder.Environment)          // validated settings
    .AddTaskFlowData(builder.Configuration)                                 // TaskFlowDbContext + health check
    .AddTaskFlowSecurity(builder.Configuration, builder.Environment)        // Identity, cookies, CSRF, CORS, rate limits
    .AddTaskFlowInfrastructure(builder.Configuration)                       // current user, e-mail, storage, access checks
    .AddTaskFlowFeatures();                                                 // feature services
builder.Services.AddTaskFlowControllers();
builder.Services.Configure<JsonOptions>(o => ServiceCollectionExtensions.ConfigureJson(o.SerializerOptions));
builder.Services.AddOpenApi("v1", o => o.AddDocumentTransformer((doc, _, _) =>
{
    doc.Info.Title = "TaskFlow API";
    doc.Info.Version = "v1";
    doc.Info.Description = "TaskFlow — Plan · Organize · Achieve. Cookie-authenticated JSON API. " +
                           "Every POST/PUT/PATCH/DELETE requires the X-XSRF-TOKEN header from GET /api/v1/auth/csrf-token.";
    return Task.CompletedTask;
}));

var app = builder.Build();

if (args.Contains("--check-smtp", StringComparer.OrdinalIgnoreCase))
{
    var transport = app.Services.GetRequiredService<TaskFlow.Api.Infrastructure.Email.IEmailTransport>();
    var result = await transport.CheckConnectivityAsync(CancellationToken.None);
    Console.WriteLine($"SMTP Check: ok={result.Ok}, mode={result.Mode}, host={result.Host ?? "(none)"}, port={result.Port}, message={result.Message}");
    Environment.ExitCode = result.Ok ? 0 : 1;
    return;
}

app.UseDefaultFiles();
app.UseStaticFiles();
app.UseTaskFlowPipeline();          // Common/Extensions/WebApplicationExtensions.cs
app.MapTaskFlowEndpoints();
await app.InitializeDatabaseAsync();

app.Run();

/// <summary>Exposed for WebApplicationFactory in integration tests.</summary>
public partial class Program;
