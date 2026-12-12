using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using OtpNet;
using TaskFlow.Api.Common.Options;
using TaskFlow.IntegrationTests.Infrastructure;

namespace TaskFlow.IntegrationTests;

public class SecurityAndAuthHardeningTests(TaskFlowApiFactory factory) : IClassFixture<TaskFlowApiFactory>
{
    [Fact]
    public async Task Two_factor_lifecycle_remember_device_recovery_codes_and_workspace_enforcement()
    {
        var user = await TestApi.SignedInUserAsync(factory, "totpuser");

        // Setup and enable 2FA
        var setup = (await user.PostAsync("/api/v1/auth/2fa/setup")).Expect(HttpStatusCode.OK);
        var sharedKey = setup.Str("sharedKey");
        Assert.Contains("otpauth://totp/", setup.Str("otpAuthUri"));

        var totp = new Totp(Base32Encoding.ToBytes(sharedKey));
        var enabled = (await user.PostAsync("/api/v1/auth/2fa/enable", new { code = totp.ComputeTotp() })).Expect(HttpStatusCode.OK);
        var recoveryCodes = enabled.Node("recoveryCodes")!.AsArray().Select(n => n!.ToString()).ToList();
        Assert.Equal(10, recoveryCodes.Count);

        // Workspace policy requiring 2FA for admins
        var ws = await TestApi.CreateWorkspaceAsync(user, "2FA Enforced WS");
        (await user.PatchAsync($"/api/v1/workspaces/{ws}", new { requireTwoFactorForAdmins = true })).Expect(HttpStatusCode.OK);

        // Add another admin who does NOT have 2FA enabled yet -> blocked until they enable 2FA
        var adminNo2fa = await TestApi.SignedInUserAsync(factory, "no2fa");
        await TestApi.AddMemberAsync(factory, user, ws, adminNo2fa, "Admin");
        var blocked = await adminNo2fa.GetAsync($"/api/v1/workspaces/{ws}");
        blocked.Expect(HttpStatusCode.Forbidden);
        Assert.Equal("two_factor_required", blocked.Code);

        // Sign out and sign back in with 2FA + rememberDevice
        (await user.PostAsync("/api/v1/auth/logout")).Expect(HttpStatusCode.OK);
        await user.RefreshCsrfAsync();
        var step1 = (await user.PostAsync("/api/v1/auth/login", new { email = user.Email, password = user.Password, rememberMe = false }))
            .Expect(HttpStatusCode.OK);
        Assert.True(step1.Bool("requiresTwoFactor"));
        var twoFaToken = step1.Str("twoFactorToken");
        (await user.GetAsync("/api/v1/auth/me")).Expect(HttpStatusCode.Unauthorized);

        // Wrong TOTP fails
        (await user.PostAsync("/api/v1/auth/2fa/verify", new { twoFactorToken = twoFaToken, code = "000000", isRecoveryCode = false, rememberDevice = false }))
            .Expect(HttpStatusCode.BadRequest);

        // Valid TOTP + rememberDevice succeeds
        var step2 = (await user.PostAsync("/api/v1/auth/2fa/verify", new { twoFactorToken = twoFaToken, code = totp.ComputeTotp(), isRecoveryCode = false, rememberDevice = true }))
            .Expect(HttpStatusCode.OK);
        user.SetCsrf(step2.Str("csrfToken"));
        Assert.False(step2.Bool("requiresTwoFactor"));
        Assert.True((await user.GetAsync("/api/v1/auth/me")).Bool("twoFactorEnabled"));

        // Remember-device cookie skips 2FA challenge on next login in the same client
        (await user.PostAsync("/api/v1/auth/logout")).Expect(HttpStatusCode.OK);
        await user.RefreshCsrfAsync();
        var remembered = (await user.PostAsync("/api/v1/auth/login", new { email = user.Email, password = user.Password, rememberMe = false }))
            .Expect(HttpStatusCode.OK);
        Assert.False(remembered.Bool("requiresTwoFactor"));
        user.SetCsrf(remembered.Str("csrfToken"));

        // Fresh client without remember-device cookie can use a recovery code once
        var fresh = new TestUser { Http = factory.CreateClient(), Email = user.Email, Password = user.Password };
        await fresh.RefreshCsrfAsync();
        var chal = (await fresh.PostAsync("/api/v1/auth/login", new { email = user.Email, password = user.Password })).Expect(HttpStatusCode.OK);
        var rec = (await fresh.PostAsync("/api/v1/auth/2fa/verify", new { twoFactorToken = chal.Str("twoFactorToken"), code = recoveryCodes[0], isRecoveryCode = true, rememberDevice = false }))
            .Expect(HttpStatusCode.OK);
        fresh.SetCsrf(rec.Str("csrfToken"));

        // Disabling 2FA requires step-up auth and is blocked while workspace enforces 2FA
        var noStepUp = await fresh.PostAsync("/api/v1/auth/2fa/disable", new { });
        noStepUp.Expect(HttpStatusCode.Forbidden);
        Assert.Equal("step_up_required", noStepUp.Code);

        var enforced = await fresh.PostAsync("/api/v1/auth/2fa/disable", new { currentPassword = user.Password });
        enforced.Expect(HttpStatusCode.UnprocessableEntity);
        Assert.Equal("two_factor_required_by_workspace", enforced.Code);
    }

    [Fact]
    public async Task Sessions_list_revoke_and_sign_out_everywhere_invalidate_cookies()
    {
        var user = await TestApi.SignedInUserAsync(factory, "sess");
        var second = new TestUser { Http = factory.CreateClient(), Email = user.Email, Password = user.Password };
        await second.RefreshCsrfAsync();
        await TestApi.LoginAsync(second);

        var list = (await user.GetAsync("/api/v1/users/me/sessions")).Expect(HttpStatusCode.OK);
        var items = list.Data!.AsArray();
        Assert.True(items.Count >= 2);
        var otherId = items.First(x => !x!["isCurrent"]!.GetValue<bool>())!["id"]!.ToString();

        (await user.DeleteAsync($"/api/v1/users/me/sessions/{otherId}")).Expect(HttpStatusCode.NoContent);
        (await second.GetAsync("/api/v1/auth/me")).Expect(HttpStatusCode.Unauthorized);
        (await user.GetAsync("/api/v1/auth/me")).Expect(HttpStatusCode.OK);

        (await user.PostAsync("/api/v1/auth/sign-out-everywhere")).Expect(HttpStatusCode.OK);
        (await user.GetAsync("/api/v1/auth/me")).Expect(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Export_and_account_deletion_require_step_up_and_anonymize_safely()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "delowner");
        var ws = await TestApi.CreateWorkspaceAsync(owner, "Owned WS");
        var heir = await TestApi.SignedInUserAsync(factory, "heir");
        await TestApi.AddMemberAsync(factory, owner, ws, heir, "Admin");

        // Export requires step-up
        (await owner.PostAsync("/api/v1/users/me/export", new { })).Expect(HttpStatusCode.Forbidden);
        var export = (await owner.PostAsync("/api/v1/users/me/export", new { currentPassword = owner.Password })).Expect(HttpStatusCode.OK);
        Assert.Equal(owner.Email, export.Str("profile.email"));

        // Sole workspace owner cannot delete account until ownership is transferred or archived
        var blocked = await owner.PostAsync("/api/v1/users/me/delete", new { currentPassword = owner.Password, confirmation = "DELETE" });
        blocked.Expect(HttpStatusCode.UnprocessableEntity);
        Assert.Equal("sole_workspace_owner", blocked.Code);

        // Transfer ownership (without password -> 403 step_up_required; with password -> 200)
        (await owner.PostAsync($"/api/v1/workspaces/{ws}/transfer-ownership", new { newOwnerUserId = heir.Id })).Expect(HttpStatusCode.Forbidden);
        (await owner.PostAsync($"/api/v1/workspaces/{ws}/transfer-ownership", new { newOwnerUserId = heir.Id, currentPassword = owner.Password })).Expect(HttpStatusCode.OK);

        // Now delete succeeds and anonymizes PII
        (await owner.PostAsync("/api/v1/users/me/delete", new { currentPassword = owner.Password, confirmation = "DELETE" })).Expect(HttpStatusCode.OK);
        (await owner.GetAsync("/api/v1/auth/me")).Expect(HttpStatusCode.Unauthorized);

        var dbUser = await factory.WithDbAsync(db => db.Users.SingleAsync(u => u.Id == owner.Id));
        Assert.True(dbUser.IsDeleted);
        Assert.Equal("Deleted User", dbUser.FullName);
        Assert.Contains("@anonymized.invalid", dbUser.Email);

        // Admin audit log shows events for the workspace
        var logs = (await heir.GetAsync($"/api/v1/admin/audit-logs?workspaceId={ws}")).Expect(HttpStatusCode.OK);
        Assert.NotEmpty(logs.Node("items")!.AsArray());
    }

    [Fact]
    public async Task Security_headers_are_present_on_api_responses()
    {
        var anon = TestApi.Anonymous(factory);
        var resp = await anon.Http.GetAsync("/api/v1/auth/csrf-token");
        Assert.Equal("nosniff", resp.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal("DENY", resp.Headers.GetValues("X-Frame-Options").Single());
        Assert.Equal("strict-origin-when-cross-origin", resp.Headers.GetValues("Referrer-Policy").Single());
        Assert.Equal("same-origin", resp.Headers.GetValues("Cross-Origin-Opener-Policy").Single());
        Assert.Contains("frame-ancestors 'none'", resp.Headers.GetValues("Content-Security-Policy").Single());
        Assert.True(resp.Headers.Contains("Permissions-Policy"));
    }

    [Fact]
    public async Task Rate_limiter_returns_429_with_retry_after_when_limit_exceeded()
    {
        using var strictFactory = factory.WithWebHostBuilder(b => b.ConfigureServices(s =>
            s.Configure<SecuritySettings>(o =>
            {
                o.AuthRequestsPerMinute = 2;
                o.AuthAccountRequestsPerMinute = 2;
                o.GlobalRequestsPerMinute = 1000;
            })));
        var anon = new TestUser
        {
            Http = strictFactory.CreateClient(),
            Email = $"rl-{Guid.NewGuid():N}@test.local",
            Password = TestApi.DefaultPassword,
            FullName = "Rate Limit"
        };
        await anon.RefreshCsrfAsync();

        await anon.PostAsync("/api/v1/auth/forgot-password", new { email = anon.Email });
        await anon.PostAsync("/api/v1/auth/forgot-password", new { email = anon.Email });
        var third = await anon.PostAsync("/api/v1/auth/forgot-password", new { email = anon.Email });
        third.Expect(HttpStatusCode.TooManyRequests);
        Assert.Equal("rate_limited", third.Code);
        Assert.True(third.Raw.Headers.Contains("Retry-After"));
    }
}
