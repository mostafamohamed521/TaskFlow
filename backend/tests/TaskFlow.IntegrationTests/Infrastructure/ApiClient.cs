using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.WebUtilities;

namespace TaskFlow.IntegrationTests.Infrastructure;

/// <summary>Parsed response envelope. <c>Data</c> is the raw JSON node so tests stay decoupled from DTO types.</summary>
public sealed record ApiResult(HttpStatusCode Status, JsonNode? Body, HttpResponseMessage Raw)
{
    public JsonNode? Data => Body?["data"];
    public string? Code => Body?["code"]?.GetValue<string>();
    public bool Success => Body?["success"]?.GetValue<bool>() == true;
    public Guid Id => System.Guid.Parse(Data!["id"]!.GetValue<string>());
    public string Str(string path) => Node(path)!.GetValue<string>();
    public Guid GuidOf(string path) => System.Guid.Parse(Str(path));
    public int Int(string path) => Node(path)!.GetValue<int>();
    public long Long(string path) => Node(path)!.GetValue<long>();
    public bool Bool(string path) => Node(path)!.GetValue<bool>();

    /// <summary>Dot path relative to <c>data</c>, e.g. "items.0.id".</summary>
    public JsonNode? Node(string path)
    {
        JsonNode? n = Data;
        foreach (var part in path.Split('.', StringSplitOptions.RemoveEmptyEntries))
            n = int.TryParse(part, out var i) ? n?[i] : n?[part];
        return n;
    }

    public ApiResult Expect(HttpStatusCode expected)
    {
        Assert.True(Status == expected, $"Expected {(int)expected} but got {(int)Status}: {Body?.ToJsonString()}");
        return this;
    }
}

/// <summary>An HTTP client with its own cookie jar (one per simulated user) that maintains the CSRF header.</summary>
public sealed class TestUser
{
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    public required HttpClient Http { get; init; }
    public Guid Id { get; set; }
    public string Email { get; init; } = "";
    public string Password { get; init; } = "";
    public string FullName { get; init; } = "";

    public void SetCsrf(string token)
    {
        Http.DefaultRequestHeaders.Remove("X-XSRF-TOKEN");
        Http.DefaultRequestHeaders.Add("X-XSRF-TOKEN", token);
    }

    public async Task RefreshCsrfAsync()
    {
        var r = await GetAsync("/api/v1/auth/csrf-token");
        SetCsrf(r.Expect(HttpStatusCode.OK).Str("token"));
    }

    public Task<ApiResult> GetAsync(string url) => SendAsync(new HttpRequestMessage(HttpMethod.Get, url));
    public Task<ApiResult> DeleteAsync(string url) => SendAsync(new HttpRequestMessage(HttpMethod.Delete, url));
    public Task<ApiResult> PostAsync(string url, object? body = null) => SendAsync(Json_(HttpMethod.Post, url, body));
    public Task<ApiResult> PatchAsync(string url, object? body) => SendAsync(Json_(HttpMethod.Patch, url, body));
    public Task<ApiResult> PutAsync(string url, object? body) => SendAsync(Json_(HttpMethod.Put, url, body));

    public Task<ApiResult> UploadAsync(string url, string fileName, byte[] content, string method = "POST", IDictionary<string, string>? fields = null)
    {
        var form = new MultipartFormDataContent();
        var file = new ByteArrayContent(content);
        file.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        form.Add(file, "file", fileName);
        foreach (var (k, v) in fields ?? new Dictionary<string, string>()) form.Add(new StringContent(v), k);
        return SendAsync(new HttpRequestMessage(new HttpMethod(method), url) { Content = form });
    }

    public async Task<(HttpStatusCode Status, byte[] Bytes, string? ContentType)> DownloadAsync(string url)
    {
        using var response = await Http.GetAsync(url);
        return (response.StatusCode, await response.Content.ReadAsByteArrayAsync(), response.Content.Headers.ContentType?.MediaType);
    }

    private static HttpRequestMessage Json_(HttpMethod method, string url, object? body) =>
        new(method, url) { Content = body is null ? null : JsonContent.Create(body, options: Json) };

    private async Task<ApiResult> SendAsync(HttpRequestMessage request)
    {
        var response = await Http.SendAsync(request);
        var text = await response.Content.ReadAsStringAsync();
        JsonNode? body = null;
        if (!string.IsNullOrWhiteSpace(text) && response.Content.Headers.ContentType?.MediaType?.Contains("json") == true)
            body = JsonNode.Parse(text);
        return new ApiResult(response.StatusCode, body, response);
    }
}

public static partial class TestApi
{
    public const string DefaultPassword = "Str0ngPassw0rd";

    public static TestUser Anonymous(TaskFlowApiFactory factory, string label = "anon") => new()
    {
        Http = factory.CreateClient(),
        Email = $"{label}-{Guid.NewGuid():N}@test.local",
        Password = DefaultPassword,
        FullName = $"{char.ToUpperInvariant(label[0])}{label[1..]} Tester"
    };

    /// <summary>Register → read confirmation mail from the dev outbox → verify → login. Returns a signed-in user.</summary>
    public static async Task<TestUser> SignedInUserAsync(TaskFlowApiFactory factory, string label = "user")
    {
        var user = Anonymous(factory, label);
        await user.RefreshCsrfAsync();
        (await user.PostAsync("/api/v1/auth/register", new { fullName = user.FullName, email = user.Email, password = user.Password, confirmPassword = user.Password }))
            .Expect(HttpStatusCode.Accepted);
        var (userId, token) = ConfirmationLink(factory, user.Email);
        (await user.PostAsync("/api/v1/auth/verify-email", new { userId, token })).Expect(HttpStatusCode.OK);
        await LoginAsync(user);
        user.Id = userId;
        return user;
    }

    public static async Task LoginAsync(TestUser user)
    {
        var login = (await user.PostAsync("/api/v1/auth/login", new { email = user.Email, password = user.Password, rememberMe = false }))
            .Expect(HttpStatusCode.OK);
        user.SetCsrf(login.Str("csrfToken"));
    }

    public static (Guid UserId, string Token) ConfirmationLink(TaskFlowApiFactory factory, string email)
    {
        var query = LinkQuery(factory, email, "email-verified");
        return (Guid.Parse(query["userId"]!), query["token"]!);
    }

    public static Dictionary<string, string?> LinkQuery(TaskFlowApiFactory factory, string email, string pathFragment)
    {
        var message = factory.Outbox.Messages.Reverse().FirstOrDefault(m =>
                          string.Equals(m.To, email, StringComparison.OrdinalIgnoreCase) && m.TextBody.Contains(pathFragment))
                      ?? throw new InvalidOperationException($"No '{pathFragment}' e-mail for {email}");
        var url = UrlRegex().Match(message.TextBody).Value;
        var uri = new Uri(url);
        return QueryHelpers.ParseQuery(uri.Query).ToDictionary(kv => kv.Key, kv => (string?)kv.Value.ToString());
    }

    public static async Task<Guid> CreateWorkspaceAsync(TestUser owner, string name = "Studio")
    {
        var r = (await owner.PostAsync("/api/v1/workspaces", new { name, type = "Team", timeZone = "Africa/Cairo", currency = "EGP" }))
            .Expect(HttpStatusCode.Created);
        return r.Id;
    }

    /// <summary>Invites <paramref name="invitee"/> and accepts with their account.</summary>
    public static async Task AddMemberAsync(TaskFlowApiFactory factory, TestUser owner, Guid workspaceId, TestUser invitee, string role)
    {
        (await owner.PostAsync($"/api/v1/workspaces/{workspaceId}/invitations", new { email = invitee.Email, role })).Expect(HttpStatusCode.Created);
        var token = LinkQuery(factory, invitee.Email, "team-invitation")["token"]!;
        (await invitee.PostAsync($"/api/v1/invitations/{token}/accept")).Expect(HttpStatusCode.OK);
    }

    public static async Task<Guid> CreateProjectAsync(TestUser user, Guid workspaceId, string name = "Website", string visibility = "Workspace", Guid[]? memberIds = null)
    {
        var r = (await user.PostAsync($"/api/v1/workspaces/{workspaceId}/projects", new { name, visibility, memberIds = memberIds ?? [] }))
            .Expect(HttpStatusCode.Created);
        return r.Id;
    }

    public static async Task<Guid> CreateTaskAsync(TestUser user, Guid projectId, string title = "Task", object? extra = null)
    {
        var body = new Dictionary<string, object?> { ["title"] = title };
        if (extra is not null)
            foreach (var p in extra.GetType().GetProperties()) body[p.Name] = p.GetValue(extra);
        var r = (await user.PostAsync($"/api/v1/projects/{projectId}/tasks", body)).Expect(HttpStatusCode.Created);
        return r.Id;
    }

    public static readonly byte[] PngBytes = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0x0D, 0x49, 0x48, 0x44, 0x52];

    [GeneratedRegex(@"https?://\S+")]
    private static partial Regex UrlRegex();
}
