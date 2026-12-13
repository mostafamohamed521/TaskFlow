using System.Collections.Concurrent;
using System.Text;
using System.Text.Encodings.Web;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Options;
using MimeKit;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Common.Security;

namespace TaskFlow.Api.Infrastructure.Email;

public sealed record EmailMessage(
    string To,
    string Subject,
    string HtmlBody,
    string TextBody,
    string TemplateName = "General",
    string? IdempotencyKey = null);

public sealed record SmtpConnectivityResult(bool Ok, string Mode, string? Host, int Port, string Message);

/// <summary>Enqueues or delivers transactional e-mail without exposing provider details to callers.</summary>
public interface IEmailService
{
    Task SendAsync(EmailMessage message, CancellationToken ct);
}

/// <summary>Low-level delivery transport used by the outbox worker and diagnostics.</summary>
public interface IEmailTransport
{
    Task SendImmediateAsync(EmailMessage message, CancellationToken ct);
    Task<SmtpConnectivityResult> CheckConnectivityAsync(CancellationToken ct);
}

/// <summary>Holds the most recent development e-mails in memory (dev sink only). Used by integration tests.</summary>
public sealed class InMemoryEmailOutbox
{
    private readonly ConcurrentQueue<EmailMessage> _messages = new();
    public IReadOnlyCollection<EmailMessage> Messages => _messages.ToArray();

    public void Add(EmailMessage m)
    {
        _messages.Enqueue(m);
        while (_messages.Count > 500 && _messages.TryDequeue(out _)) { }
    }

    public EmailMessage? LastTo(string email) =>
        _messages.Reverse().FirstOrDefault(m => string.Equals(m.To, email, StringComparison.OrdinalIgnoreCase));
}

/// <summary>
/// Development sink: NEVER sends over the network. Logs masked recipient + template + outcome
/// and writes the message to a local git-ignored folder so developers can click links.
/// </summary>
public sealed class DevelopmentEmailSink(
    IOptions<EmailSettings> options,
    IHostEnvironment env,
    InMemoryEmailOutbox outbox,
    ILogger<DevelopmentEmailSink> logger) : IEmailService, IEmailTransport
{
    public Task SendAsync(EmailMessage message, CancellationToken ct) => SendImmediateAsync(message, ct);

    public async Task SendImmediateAsync(EmailMessage message, CancellationToken ct)
    {
        outbox.Add(message);
        string? file = null;
        var dir = options.Value.DevSinkDirectory;
        if (!string.IsNullOrWhiteSpace(dir))
        {
            var full = Path.IsPathRooted(dir) ? dir : Path.Combine(env.ContentRootPath, dir);
            Directory.CreateDirectory(full);
            file = Path.Combine(full, $"{DateTime.UtcNow:yyyyMMdd-HHmmss-fff}-{Guid.NewGuid():N}.txt");
            await File.WriteAllTextAsync(file,
                $"To: {message.To}\nTemplate: {message.TemplateName}\nSubject: {message.Subject}\n\n{message.TextBody}\n",
                Encoding.UTF8, ct);
        }
        logger.LogInformation("DEV EMAIL (not sent) template={Template} to={Recipient} outcome=Stored path={File}",
            message.TemplateName, TextNormalizer.MaskEmail(message.To), file ?? "(memory only)");
    }

    public Task<SmtpConnectivityResult> CheckConnectivityAsync(CancellationToken ct) =>
        Task.FromResult(new SmtpConnectivityResult(true, "DevelopmentSink", null, 0, "Development sink active; network SMTP is disabled."));
}

/// <summary>Explicit no-send mode (<c>Email:Mode = Disabled</c>).</summary>
public sealed class DisabledEmailService(ILogger<DisabledEmailService> logger) : IEmailService, IEmailTransport
{
    public Task SendAsync(EmailMessage message, CancellationToken ct) => SendImmediateAsync(message, ct);

    public Task SendImmediateAsync(EmailMessage message, CancellationToken ct)
    {
        logger.LogWarning("E-mail disabled: dropped template={Template} to={Recipient} outcome=Dropped",
            message.TemplateName, TextNormalizer.MaskEmail(message.To));
        return Task.CompletedTask;
    }

    public Task<SmtpConnectivityResult> CheckConnectivityAsync(CancellationToken ct) =>
        Task.FromResult(new SmtpConnectivityResult(true, "Disabled", null, 0, "E-mail delivery is explicitly disabled."));
}

/// <summary>
/// MailKit SMTP transport configured for Gmail (port 587 STARTTLS or 465 SSL) or any standard SMTP relay.
/// Certificate validation stays enabled; credentials are never logged.
/// </summary>
public sealed class MailKitSmtpTransport(
    IOptions<EmailSettings> options,
    ILogger<MailKitSmtpTransport> logger) : IEmailTransport
{
    public async Task SendImmediateAsync(EmailMessage message, CancellationToken ct)
    {
        var s = options.Value;
        ValidateSmtpConfig(s);

        var mime = BuildMimeMessage(s, message);
        using var client = CreateClient(s.Smtp);

        await ConnectAndAuthenticateAsync(client, s.Smtp, ct);
        await client.SendAsync(mime, ct);
        await client.DisconnectAsync(true, ct);

        logger.LogInformation("SMTP e-mail delivered template={Template} to={Recipient} outcome=Sent",
            message.TemplateName, TextNormalizer.MaskEmail(message.To));
    }

    public async Task<SmtpConnectivityResult> CheckConnectivityAsync(CancellationToken ct)
    {
        var s = options.Value;
        if (string.IsNullOrWhiteSpace(s.Smtp.Host))
            return new SmtpConnectivityResult(false, "Smtp", null, s.Smtp.Port, "Email:Smtp:Host is not configured.");

        try
        {
            using var client = CreateClient(s.Smtp);
            await ConnectAndAuthenticateAsync(client, s.Smtp, ct);
            await client.NoOpAsync(ct);
            await client.DisconnectAsync(true, ct);
            return new SmtpConnectivityResult(true, "Smtp", s.Smtp.Host, s.Smtp.Port, "SMTP connection and authentication succeeded.");
        }
        catch (Exception ex)
        {
            logger.LogWarning("SMTP connectivity check failed for {Host}:{Port}: {ErrorType}", s.Smtp.Host, s.Smtp.Port, ex.GetType().Name);
            return new SmtpConnectivityResult(false, "Smtp", s.Smtp.Host, s.Smtp.Port, $"SMTP check failed ({ex.GetType().Name}): {SanitizeSmtpError(ex.Message)}");
        }
    }

    internal static MimeMessage BuildMimeMessage(EmailSettings s, EmailMessage message)
    {
        var mime = new MimeMessage();
        mime.From.Add(new MailboxAddress(s.FromName, s.FromAddress));
        mime.To.Add(MailboxAddress.Parse(message.To));
        mime.Subject = message.Subject;
        var builder = new BodyBuilder
        {
            HtmlBody = message.HtmlBody,
            TextBody = message.TextBody
        };
        mime.Body = builder.ToMessageBody();
        return mime;
    }

    internal static SecureSocketOptions ResolveSocketOptions(SmtpSettings smtp)
    {
        if (!smtp.EnableSsl) return SecureSocketOptions.None;
        return smtp.Port == 465 ? SecureSocketOptions.SslOnConnect : SecureSocketOptions.StartTls;
    }

    private static SmtpClient CreateClient(SmtpSettings smtp) => new()
    {
        Timeout = Math.Clamp(smtp.TimeoutSeconds, 3, 120) * 1000,
        CheckCertificateRevocation = true
    };

    private static async Task ConnectAndAuthenticateAsync(SmtpClient client, SmtpSettings smtp, CancellationToken ct)
    {
        await client.ConnectAsync(smtp.Host!, smtp.Port, ResolveSocketOptions(smtp), ct);
        if (!string.IsNullOrWhiteSpace(smtp.Username))
            await client.AuthenticateAsync(smtp.Username, smtp.Password ?? string.Empty, ct);
    }

    private static void ValidateSmtpConfig(EmailSettings s)
    {
        if (string.IsNullOrWhiteSpace(s.Smtp.Host))
            throw new InvalidOperationException("Email:Smtp:Host is not configured.");
        if (string.IsNullOrWhiteSpace(s.FromAddress))
            throw new InvalidOperationException("Email:FromAddress is not configured.");
    }

    internal static string SanitizeSmtpError(string? message)
    {
        if (string.IsNullOrWhiteSpace(message)) return "Unknown SMTP error.";
        return message.Length > 300 ? message[..300] : message;
    }
}

/// <summary>Readiness/diagnostics check for SMTP transport (tagged <c>smtp</c>).</summary>
public sealed class SmtpHealthCheck(IEmailTransport transport) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        var result = await transport.CheckConnectivityAsync(cancellationToken);
        return result.Ok
            ? HealthCheckResult.Healthy(result.Message)
            : HealthCheckResult.Unhealthy(result.Message);
    }
}

/// <summary>Builds frontend links that carry one-time tokens or navigation targets.</summary>
public sealed class LinkBuilder(IOptions<AppUrlOptions> options)
{
    private string Base => options.Value.FrontendBaseUrl.TrimEnd('/');

    private string Build(string path, IDictionary<string, string?> query) =>
        QueryHelpers.AddQueryString(Base + path, query);

    public string AppHome() => Base + "/index.html";

    /// <summary>The signed-in home (Overview). Notification e-mails link here.</summary>
    public string Overview() => Base + "/pages/app/dashboard/index.html";

    public string SecuritySettings() => Base + options.Value.SecuritySettingsPath;

    public string ResetPasswordPage() => Base + options.Value.ResetPasswordPath;

    public string ConfirmEmail(Guid userId, string token) =>
        Build(options.Value.ConfirmEmailPath, new Dictionary<string, string?> { ["userId"] = userId.ToString(), ["token"] = token });

    public string ResetPassword(string email, string token) =>
        Build(options.Value.ResetPasswordPath, new Dictionary<string, string?> { ["email"] = email, ["token"] = token });

    public string ConfirmEmailChange(Guid userId, string newEmail, string token) =>
        Build(options.Value.ConfirmEmailChangePath, new Dictionary<string, string?> { ["userId"] = userId.ToString(), ["email"] = newEmail, ["token"] = token });

    public string AcceptWorkspaceInvitation(string token) =>
        Build(options.Value.AcceptInvitationPath, new Dictionary<string, string?> { ["token"] = token });

    public string AcceptClientInvitation(string token) =>
        Build(options.Value.AcceptClientInvitationPath, new Dictionary<string, string?> { ["token"] = token });
}

/// <summary>Brand-consistent, localisable HTML + plain-text transactional templates. All dynamic values are encoded.</summary>
public static class EmailTemplates
{
    private static readonly HtmlEncoder Html = HtmlEncoder.Default;

    private static bool IsArabic(string? lang) =>
        !string.IsNullOrWhiteSpace(lang) && lang.StartsWith("ar", StringComparison.OrdinalIgnoreCase);

    private static EmailMessage Make(
        string to,
        string templateName,
        string subject,
        string heading,
        string intro,
        string? actionText,
        string? url,
        string footer,
        string? lang = null,
        string? idempotencyKey = null)
    {
        var dir = IsArabic(lang) ? "rtl" : "ltr";
        var htmlLang = IsArabic(lang) ? "ar" : "en";
        var actionBlock = !string.IsNullOrWhiteSpace(actionText) && !string.IsNullOrWhiteSpace(url)
            ? $"""<p style="margin:28px 0"><a href="{Html.Encode(url)}" style="background:#4CAF7B;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block;font-weight:600">{Html.Encode(actionText)}</a></p>"""
            : string.Empty;

        var html = $"""
            <!DOCTYPE html>
            <html lang="{htmlLang}" dir="{dir}">
            <body style="margin:0;padding:0;background:#FCFAF6;">
            <div style="font-family:Inter,Arial,sans-serif;background:#FCFAF6;padding:24px;color:#1F2937">
              <div style="max-width:560px;margin:auto;background:#ffffff;border-radius:12px;padding:32px;border:1px solid #E6F4EC">
                <div style="font-size:13px;font-weight:700;color:#4CAF7B;letter-spacing:.04em;text-transform:uppercase;margin-bottom:8px">TaskFlow</div>
                <h1 style="color:#0D2C26;font-size:22px;margin:0 0 12px">{Html.Encode(heading)}</h1>
                <p style="line-height:1.6;margin:0 0 16px">{Html.Encode(intro)}</p>
                {actionBlock}
                <p style="color:#64748B;font-size:13px;line-height:1.6;margin:16px 0 8px">{Html.Encode(footer)}</p>
                <p style="color:#94A3B8;font-size:12px;margin:16px 0 0">TaskFlow — Plan · Organize · Achieve</p>
              </div>
            </div>
            </body>
            </html>
            """;

        var textAction = !string.IsNullOrWhiteSpace(actionText) && !string.IsNullOrWhiteSpace(url)
            ? $"\n\n{actionText}: {url}"
            : string.Empty;
        var text = $"{heading}\n\n{intro}{textAction}\n\n{footer}\n\nTaskFlow — Plan · Organize · Achieve";
        return new EmailMessage(to, subject, html, text, templateName, idempotencyKey);
    }

    /// <summary>Mirror of an in-app notification, in the platform e-mail design.</summary>
    public static EmailMessage Notification(string to, string title, string body, string url, string? lang = null, string? idempotencyKey = null) =>
        IsArabic(lang)
            ? Make(to, "Notification", $"TaskFlow: {title}", title, body, "فتح TaskFlow", url,
                "وصلك هذا البريد لأنك مفعّل إشعارات TaskFlow. يمكنك تغيير ذلك من الإعدادات > الإشعارات.", lang, idempotencyKey)
            : Make(to, "Notification", $"TaskFlow: {title}", title, body, "Open TaskFlow", url,
                "You received this because notifications are on for your TaskFlow account. Change this in Settings > Notifications.", lang, idempotencyKey);

    public static EmailMessage ConfirmEmail(string to, string name, string url, string? lang = null) =>
        IsArabic(lang)
            ? Make(to, "ConfirmEmail", "تأكيد حساب TaskFlow الخاص بك", $"مرحباً، {name}",
                "يرجى تأكيد عنوان بريدك الإلكتروني لتفعيل حساب TaskFlow الخاص بك.",
                "تأكيد البريد الإلكتروني", url, "إذا لم تقم بإنشاء حساب، يمكنك تجاهل هذه الرسالة.", lang)
            : Make(to, "ConfirmEmail", "Confirm your TaskFlow account", $"Welcome, {name}",
                "Please confirm your e-mail address to activate your TaskFlow account.",
                "Confirm e-mail", url, "If you did not create an account you can ignore this message.", lang);

    public static EmailMessage Welcome(string to, string name, string appUrl, string? lang = null) =>
        IsArabic(lang)
            ? Make(to, "Welcome", "مرحباً بك في TaskFlow", $"تم تفعيل حسابك يا {name}",
                "تم تأكيد بريدك الإلكتروني بنجاح. يمكنك الآن إنشاء مساحة عمل والبدء في تنظيم مشاريعك.",
                "فتح TaskFlow", appUrl, "أهلاً بك معنا.", lang)
            : Make(to, "Welcome", "Welcome to TaskFlow", $"You're all set, {name}",
                "Your e-mail address is confirmed. Sign in to create your workspace and start organizing your projects.",
                "Open TaskFlow", appUrl, "Glad to have you with us.", lang);

    public static EmailMessage ResetPassword(string to, string url, string? lang = null) =>
        IsArabic(lang)
            ? Make(to, "ResetPassword", "إعادة تعيين كلمة مرور TaskFlow", "طلب إعادة تعيين كلمة المرور",
                "تلقينا طلباً لإعادة تعيين كلمة المرور الخاصة بك. هذا الرابط صالح لفترة محدودة ويُستخدم مرة واحدة.",
                "اختيار كلمة مرور جديدة", url, "إذا لم تطلب ذلك، فلن تتغير كلمة مرورك ويمكنك تجاهل الرسالة.", lang)
            : Make(to, "ResetPassword", "Reset your TaskFlow password", "Password reset requested",
                "We received a request to reset your password. The link expires soon and can be used once.",
                "Choose a new password", url, "If you did not request this, no action is needed; your password is unchanged.", lang);

    public static EmailMessage ConfirmEmailChange(string to, string url, string? lang = null) =>
        IsArabic(lang)
            ? Make(to, "ConfirmEmailChange", "تأكيد البريد الإلكتروني الجديد في TaskFlow", "تأكيد تغيير البريد الإلكتروني",
                "قم بتأكيد أن هذا العنوان يجب أن يصبح بريد تسجيل الدخول لحسابك.",
                "تأكيد البريد الجديد", url, "إذا لم تطلب هذا التغيير، تجاهل هذه الرسالة وراجع أمان حسابك.", lang)
            : Make(to, "ConfirmEmailChange", "Confirm your new TaskFlow e-mail", "Confirm e-mail change",
                "Confirm that this address should become the sign-in e-mail of your TaskFlow account.",
                "Confirm new e-mail", url, "If you did not request this change, ignore this message and review your account security.", lang);

    public static EmailMessage WorkspaceInvitation(string to, string inviter, string workspace, string role, string url, DateTime expiresAt, string? lang = null) =>
        IsArabic(lang)
            ? Make(to, "WorkspaceInvitation", $"دعوة للانضمام إلى {workspace} على TaskFlow", $"انضم إلى {workspace}",
                $"دعاك {inviter} للانضمام إلى مساحة العمل \"{workspace}\" بدور {role}.",
                "مراجعة الدعوة", url, $"تنتهي هذه الدعوة في {expiresAt:yyyy-MM-dd HH:mm} UTC وتُستخدم مرة واحدة.", lang)
            : Make(to, "WorkspaceInvitation", $"You are invited to {workspace} on TaskFlow", $"Join {workspace}",
                $"{inviter} invited you to join the workspace \"{workspace}\" as {role}.",
                "Review invitation", url, $"This invitation expires on {expiresAt:yyyy-MM-dd HH:mm} UTC and can be used once.", lang);

    public static EmailMessage ClientInvitation(string to, string workspace, string client, string url, DateTime expiresAt, string? lang = null) =>
        IsArabic(lang)
            ? Make(to, "ClientInvitation", $"دعوة بوابة العميل من {workspace}", "بوابة العميل في TaskFlow",
                $"دعتك {workspace} لمراجعة الأعمال المشتركة للعميل {client} في بوابة العميل.",
                "فتح الدعوة", url, $"تنتهي هذه الدعوة في {expiresAt:yyyy-MM-dd HH:mm} UTC وتُستخدم مرة واحدة.", lang)
            : Make(to, "ClientInvitation", $"Client portal access from {workspace}", "Your TaskFlow client portal",
                $"{workspace} invited you to review shared work for {client} in the TaskFlow client portal.",
                "Open invitation", url, $"This invitation expires on {expiresAt:yyyy-MM-dd HH:mm} UTC and can be used once.", lang);

    public static EmailMessage SecurityAlertLockout(string to, string name, DateTime occurredAtUtc, string? ipPrefix, string resetUrl, string? lang = null) =>
        Make(to, "SecurityAlertLockout", "TaskFlow security alert: account temporarily locked", "Security alert: repeated sign-in failures",
            $"Hi {name}, your account was temporarily locked on {occurredAtUtc:yyyy-MM-dd HH:mm} UTC after multiple failed sign-in attempts" +
            (string.IsNullOrWhiteSpace(ipPrefix) ? "." : $" from network {ipPrefix}."),
            "Reset password", resetUrl,
            "If this was not you, reset your password immediately and review your active sessions.", lang);

    public static EmailMessage SecurityAlertNewDevice(string to, string name, DateTime occurredAtUtc, string? userAgent, string? ipPrefix, string securityUrl, string? lang = null) =>
        Make(to, "SecurityAlertNewDevice", "TaskFlow security alert: new device sign-in", "New sign-in to your account",
            $"Hi {name}, a new sign-in to your TaskFlow account occurred on {occurredAtUtc:yyyy-MM-dd HH:mm} UTC" +
            (string.IsNullOrWhiteSpace(userAgent) ? "" : $" ({userAgent})") +
            (string.IsNullOrWhiteSpace(ipPrefix) ? "." : $" from network {ipPrefix}."),
            "Review security settings", securityUrl,
            "If you do not recognize this sign-in, change your password and sign out everywhere immediately.", lang);

    public static EmailMessage SecurityAlertPasswordChanged(string to, string name, DateTime occurredAtUtc, string securityUrl, string? lang = null) =>
        Make(to, "SecurityAlertPasswordChanged", "TaskFlow security alert: password changed", "Your password was changed",
            $"Hi {name}, the password for your TaskFlow account was changed on {occurredAtUtc:yyyy-MM-dd HH:mm} UTC.",
            "Review security settings", securityUrl,
            "If you did not make this change, reset your password immediately.", lang);

    public static EmailMessage SecurityAlertEmailChangeOldAddress(string to, string name, string newEmailMasked, DateTime occurredAtUtc, string securityUrl, string? lang = null) =>
        Make(to, "SecurityAlertEmailChange", "TaskFlow security alert: e-mail change requested", "E-mail change requested",
            $"Hi {name}, a request was made on {occurredAtUtc:yyyy-MM-dd HH:mm} UTC to change your TaskFlow sign-in e-mail to {newEmailMasked}.",
            "Review security settings", securityUrl,
            "If you did not request this change, sign out everywhere and change your password immediately.", lang);

    public static EmailMessage SecurityAlertTwoFactorChanged(string to, string name, bool enabled, DateTime occurredAtUtc, string securityUrl, string? lang = null) =>
        Make(to, "SecurityAlertTwoFactor", $"TaskFlow security alert: two-factor authentication {(enabled ? "enabled" : "disabled")}",
            $"Two-factor authentication {(enabled ? "enabled" : "disabled")}",
            $"Hi {name}, two-factor authentication on your TaskFlow account was {(enabled ? "enabled" : "disabled")} on {occurredAtUtc:yyyy-MM-dd HH:mm} UTC.",
            "Review security settings", securityUrl,
            "If you did not make this change, secure your account immediately.", lang);

    public static EmailMessage TestEmail(string to, string requestedBy, DateTime sentAtUtc, string? lang = null) =>
        Make(to, "TestEmail", "TaskFlow SMTP test e-mail", "SMTP configuration verified",
            $"This test e-mail was triggered by {requestedBy} on {sentAtUtc:yyyy-MM-dd HH:mm:ss} UTC to verify TaskFlow SMTP delivery.",
            null, null,
            "No action is required.", lang);
}
