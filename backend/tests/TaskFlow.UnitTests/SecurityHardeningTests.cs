using System.Net;
using System.Reflection;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using OtpNet;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Infrastructure.Security;

namespace TaskFlow.UnitTests;

public class SecurityHardeningTests
{
    [Fact]
    public void Argon2_hasher_hashes_verifies_and_upgrades_legacy_pbkdf2()
    {
        var hasher = new Argon2PasswordHasher();
        var user = new ApplicationUser { Id = Guid.NewGuid(), Email = "a@b.co", UserName = "a@b.co" };

        var argonHash = hasher.HashPassword(user, "correct horse battery staple");
        Assert.StartsWith("$argon2id$v=19$m=19456,t=2,p=1$", argonHash);
        Assert.Equal(PasswordVerificationResult.Success, hasher.VerifyHashedPassword(user, argonHash, "correct horse battery staple"));
        Assert.Equal(PasswordVerificationResult.Failed, hasher.VerifyHashedPassword(user, argonHash, "wrong password"));

        var legacyHasher = new PasswordHasher<ApplicationUser>();
        var legacyHash = legacyHasher.HashPassword(user, "legacy-pass-1234");
        Assert.Equal(PasswordVerificationResult.SuccessRehashNeeded, hasher.VerifyHashedPassword(user, legacyHash, "legacy-pass-1234"));
    }

    private sealed class StubBreachedChecker(bool breached) : IBreachedPasswordChecker
    {
        public Task<bool> IsBreachedAsync(string password, CancellationToken ct = default) => Task.FromResult(breached);
    }

    [Fact]
    public async Task Password_validator_enforces_length_12_no_pii_and_breach_check_without_composition_theatre()
    {
        var opts = Options.Create(new SecuritySettings { PasswordMinLength = 12, CheckBreachedPasswords = true });
        var user = new ApplicationUser { Email = "mona.adel@example.com", FullName = "Mona Adel" };

        var cleanValidator = new TaskFlowPasswordValidator(opts, new StubBreachedChecker(false));
        Assert.False((await cleanValidator.ValidateAsync(null!, user, "short123")).Succeeded);
        Assert.False((await cleanValidator.ValidateAsync(null!, user, "hello monaadel 2026")).Succeeded);
        Assert.False((await cleanValidator.ValidateAsync(null!, user, "my adel secret phrase")).Succeeded);
        // Passphrase with all lowercase >= 12 chars and no PII passes (no composition theatre).
        Assert.True((await cleanValidator.ValidateAsync(null!, user, "correct horse battery staple")).Succeeded);

        var breachedValidator = new TaskFlowPasswordValidator(opts, new StubBreachedChecker(true));
        var res = await breachedValidator.ValidateAsync(null!, user, "correct horse battery staple");
        Assert.False(res.Succeeded);
        Assert.Contains(res.Errors, e => e.Code == "PasswordBreached");
    }

    [Fact]
    public void Totp_helper_generates_uri_and_verifies_live_codes()
    {
        var key = Base32Encoding.ToString(KeyGeneration.GenerateRandomKey(20));
        var uri = TotpHelper.BuildOtpAuthUri("mona@example.com", key);
        Assert.StartsWith("otpauth://totp/", uri);
        Assert.Contains(key, uri);

        var totp = new Totp(Base32Encoding.ToBytes(key));
        var code = totp.ComputeTotp();
        Assert.True(TotpHelper.VerifyCode(key, code));
        Assert.False(TotpHelper.VerifyCode(key, "000000"));
        Assert.False(TotpHelper.VerifyCode(key, "123"));
    }

    [Fact]
    public void Every_controller_action_has_explicit_authorization_or_allow_anonymous()
    {
        var controllers = typeof(ApiControllerBase).Assembly.GetTypes()
            .Where(t => !t.IsAbstract && typeof(ControllerBase).IsAssignableFrom(t))
            .ToList();

        Assert.NotEmpty(controllers);
        foreach (var controller in controllers)
        {
            var classHasAuth = controller.GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true).Any();
            var classHasAnon = controller.GetCustomAttributes(typeof(AllowAnonymousAttribute), inherit: true).Any();
            var actions = controller.GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly)
                .Where(m => !m.IsSpecialName && m.GetCustomAttributes(typeof(NonActionAttribute), inherit: true).Length == 0);

            foreach (var action in actions)
            {
                var hasAuth = classHasAuth || action.GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true).Any();
                var hasAnon = classHasAnon || action.GetCustomAttributes(typeof(AllowAnonymousAttribute), inherit: true).Any();
                Assert.True(hasAuth || hasAnon, $"{controller.Name}.{action.Name} has neither [Authorize] nor [AllowAnonymous].");
            }
        }
    }

    [Fact]
    public void Client_context_helper_masks_ip_to_prefix()
    {
        var ctx = new DefaultHttpContext();
        ctx.Connection.RemoteIpAddress = IPAddress.Parse("198.51.100.42");
        Assert.Equal("198.51.100.0/24", ClientContextHelper.GetIpPrefix(ctx));

        ctx.Connection.RemoteIpAddress = IPAddress.Parse("2001:db8:85a3::8a2e:370:7334");
        Assert.Equal("2001:0db8:85a3::/48", ClientContextHelper.GetIpPrefix(ctx));
    }
}
