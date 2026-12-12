using System.Net;
using Microsoft.EntityFrameworkCore;
using TaskFlow.IntegrationTests.Infrastructure;

namespace TaskFlow.IntegrationTests;

public class AuthTests(TaskFlowApiFactory factory) : IClassFixture<TaskFlowApiFactory>
{
    [Fact]
    public async Task Register_verify_login_me_logout_round_trip()
    {
        var user = await TestApi.SignedInUserAsync(factory, "alice");

        var me = (await user.GetAsync("/api/v1/auth/me")).Expect(HttpStatusCode.OK);
        Assert.Equal(user.Email, me.Str("user.email"));
        Assert.True(me.Bool("user.emailConfirmed"));
        Assert.True(me.Bool("needsOnboarding"));
        Assert.True(me.Raw.Headers.Contains("X-Correlation-Id"));

        (await user.PostAsync("/api/v1/auth/logout")).Expect(HttpStatusCode.OK);
        var after = await user.GetAsync("/api/v1/auth/me");
        after.Expect(HttpStatusCode.Unauthorized);
        Assert.Equal("unauthenticated", after.Code);   // JSON, not an HTML redirect
    }

    [Fact]
    public async Task Unauthenticated_requests_get_401_json_not_redirects()
    {
        var anon = TestApi.Anonymous(factory);
        var r = await anon.GetAsync("/api/v1/workspaces");
        r.Expect(HttpStatusCode.Unauthorized);
        Assert.False(r.Success);
        Assert.Null(r.Raw.Headers.Location);
    }

    [Fact]
    public async Task Unconfirmed_email_cannot_sign_in_but_wrong_password_reveals_nothing()
    {
        var user = TestApi.Anonymous(factory, "unconfirmed");
        await user.RefreshCsrfAsync();
        (await user.PostAsync("/api/v1/auth/register", new { fullName = "Un Confirmed", email = user.Email, password = user.Password, confirmPassword = user.Password }))
            .Expect(HttpStatusCode.Accepted);

        var right = await user.PostAsync("/api/v1/auth/login", new { email = user.Email, password = user.Password });
        right.Expect(HttpStatusCode.Forbidden);
        Assert.Equal("email_not_confirmed", right.Code);

        var wrong = await user.PostAsync("/api/v1/auth/login", new { email = user.Email, password = "Wr0ngPassword" });
        wrong.Expect(HttpStatusCode.Unauthorized);
        Assert.Equal("invalid_credentials", wrong.Code);
    }

    [Fact]
    public async Task Unknown_email_and_wrong_password_return_identical_errors()
    {
        var user = await TestApi.SignedInUserAsync(factory, "enum");
        var anon = TestApi.Anonymous(factory);
        await anon.RefreshCsrfAsync();
        var unknown = await anon.PostAsync("/api/v1/auth/login", new { email = "nobody-" + Guid.NewGuid() + "@test.local", password = "Whatever1A" });
        var wrong = await anon.PostAsync("/api/v1/auth/login", new { email = user.Email, password = "Whatever1A" });
        unknown.Expect(HttpStatusCode.Unauthorized);
        wrong.Expect(HttpStatusCode.Unauthorized);
        Assert.Equal(unknown.Body!["message"]!.ToString(), wrong.Body!["message"]!.ToString());
    }

    [Fact]
    public async Task Duplicate_registration_is_indistinguishable_and_creates_no_second_account()
    {
        var user = await TestApi.SignedInUserAsync(factory, "dup");
        var other = TestApi.Anonymous(factory);
        await other.RefreshCsrfAsync();
        var r = await other.PostAsync("/api/v1/auth/register", new { fullName = "Someone Else", email = user.Email, password = "An0therPassword", confirmPassword = "An0therPassword" });
        r.Expect(HttpStatusCode.Accepted);
        var count = await factory.WithDbAsync(db => db.Users.CountAsync(u => u.Email == user.Email));
        Assert.Equal(1, count);
    }

    [Fact]
    public async Task State_changing_requests_without_csrf_token_are_rejected()
    {
        var user = await TestApi.SignedInUserAsync(factory, "csrf");
        user.Http.DefaultRequestHeaders.Remove("X-XSRF-TOKEN");
        var r = await user.PostAsync("/api/v1/workspaces", new { name = "No token" });
        r.Expect(HttpStatusCode.BadRequest);
        Assert.Equal("csrf_invalid", r.Code);

        user.SetCsrf("forged-token-value");
        (await user.PostAsync("/api/v1/workspaces", new { name = "Bad token" })).Expect(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Login_itself_requires_csrf_token()
    {
        var anon = TestApi.Anonymous(factory);
        var r = await anon.PostAsync("/api/v1/auth/login", new { email = anon.Email, password = anon.Password });
        r.Expect(HttpStatusCode.BadRequest);
        Assert.Equal("csrf_invalid", r.Code);
    }

    [Fact]
    public async Task Validation_errors_use_envelope_with_camel_case_keys()
    {
        var anon = TestApi.Anonymous(factory);
        await anon.RefreshCsrfAsync();
        var r = await anon.PostAsync("/api/v1/auth/register", new { fullName = "Valid Name", email = "not-an-email", password = "Str0ngPassw0rd", confirmPassword = "different" });
        r.Expect(HttpStatusCode.BadRequest);
        Assert.Equal("validation_failed", r.Code);
        Assert.NotNull(r.Body!["errors"]!["email"]);
        Assert.NotNull(r.Body!["errors"]!["confirmPassword"]);
    }

    [Fact]
    public async Task Weak_passwords_are_rejected_by_identity_policy()
    {
        var anon = TestApi.Anonymous(factory);
        await anon.RefreshCsrfAsync();
        var r = await anon.PostAsync("/api/v1/auth/register", new { fullName = "Weak Pw", email = anon.Email, password = "short123", confirmPassword = "short123" });
        r.Expect(HttpStatusCode.BadRequest);
        Assert.NotNull(r.Body!["errors"]!["password"]);
    }

    [Fact]
    public async Task Forgot_password_is_generic_and_reset_works_with_emailed_token()
    {
        var user = await TestApi.SignedInUserAsync(factory, "reset");
        var anon = TestApi.Anonymous(factory);
        await anon.RefreshCsrfAsync();

        var unknown = await anon.PostAsync("/api/v1/auth/forgot-password", new { email = "ghost-" + Guid.NewGuid() + "@test.local" });
        var known = await anon.PostAsync("/api/v1/auth/forgot-password", new { email = user.Email });
        unknown.Expect(HttpStatusCode.OK);
        known.Expect(HttpStatusCode.OK);
        Assert.Equal(unknown.Body!["message"]!.ToString(), known.Body!["message"]!.ToString());

        var token = TestApi.LinkQuery(factory, user.Email, "reset-password")["token"];
        (await anon.PostAsync("/api/v1/auth/reset-password", new { email = user.Email, token, newPassword = "N3wPassword!", confirmPassword = "N3wPassword!" }))
            .Expect(HttpStatusCode.OK);
        (await anon.PostAsync("/api/v1/auth/reset-password", new { email = user.Email, token, newPassword = "N3wPassword2!", confirmPassword = "N3wPassword2!" }))
            .Expect(HttpStatusCode.BadRequest); // single use (security stamp changed)

        var fresh = new TestUser { Http = factory.CreateClient(), Email = user.Email, Password = "N3wPassword!" };
        await fresh.RefreshCsrfAsync();
        await TestApi.LoginAsync(fresh);
    }

    [Fact]
    public async Task Change_password_requires_current_password()
    {
        var user = await TestApi.SignedInUserAsync(factory, "chpw");
        var bad = await user.PostAsync("/api/v1/auth/change-password", new { currentPassword = "Wrong1Password", newPassword = "Brand1NewPass", confirmPassword = "Brand1NewPass" });
        bad.Expect(HttpStatusCode.BadRequest);
        Assert.NotNull(bad.Body!["errors"]!["currentPassword"]);
        (await user.PostAsync("/api/v1/auth/change-password", new { currentPassword = user.Password, newPassword = "Brand1NewPass", confirmPassword = "Brand1NewPass" }))
            .Expect(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Profile_and_preferences_are_scoped_to_the_signed_in_user()
    {
        var user = await TestApi.SignedInUserAsync(factory, "profile");
        (await user.PatchAsync("/api/v1/users/me", new { fullName = "Renamed Person", jobTitle = "Designer" })).Expect(HttpStatusCode.OK);
        Assert.Equal("Renamed Person", (await user.GetAsync("/api/v1/users/me")).Str("fullName"));

        var prefs = (await user.PutAsync("/api/v1/users/me/preferences", new { timeZone = "Africa/Cairo", currency = "EGP", language = "ar", theme = "Dark", weekStartsOn = "Saturday" }))
            .Expect(HttpStatusCode.OK);
        Assert.Equal("Dark", prefs.Str("theme"));
        (await user.PutAsync("/api/v1/users/me/preferences", new { timeZone = "Nowhere/City", currency = "EGP", language = "ar", theme = "Dark", weekStartsOn = "Saturday" }))
            .Expect(HttpStatusCode.BadRequest);

        var avatar = (await user.UploadAsync("/api/v1/users/me/avatar", "me.png", TestApi.PngBytes, "PUT")).Expect(HttpStatusCode.OK);
        var url = avatar.Str("avatarUrl");
        var (status, bytes, type) = await user.DownloadAsync(url);
        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal("image/png", type);
        Assert.Equal(TestApi.PngBytes, bytes);

        // A stranger who shares no workspace cannot fetch the avatar.
        var stranger = await TestApi.SignedInUserAsync(factory, "stranger");
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.DownloadAsync(url)).Status);
    }

    [Fact]
    public async Task Unknown_routes_return_json_404()
    {
        var user = await TestApi.SignedInUserAsync(factory, "routes");
        var r = await user.GetAsync("/api/v1/does-not-exist");
        r.Expect(HttpStatusCode.NotFound);
        Assert.Equal("not_found", r.Code);
    }

    [Fact]
    public async Task Health_endpoints_are_available()
    {
        var anon = TestApi.Anonymous(factory);
        var live = await anon.Http.GetAsync("/health/live");
        var ready = await anon.Http.GetAsync("/health/ready");
        Assert.Equal(HttpStatusCode.OK, live.StatusCode);
        Assert.Equal(HttpStatusCode.OK, ready.StatusCode);
    }
}
