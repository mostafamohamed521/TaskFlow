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

    private enum Tone { Default, Security }

    private static IReadOnlyList<(string Label, string Value)> Details(params (string Label, string? Value)[] rows) =>
        rows.Where(r => !string.IsNullOrWhiteSpace(r.Value)).Select(r => (r.Label, r.Value!)).ToList();

    private static string Row(string label, string value, string align) =>
        $"""<tr><td style="padding:8px 0;border-top:1px solid #E6EEE9;color:#64748B;font-size:13px;text-align:{align}">{Html.Encode(label)}</td><td style="padding:8px 0;border-top:1px solid #E6EEE9;color:#0D2C26;font-size:14px;font-weight:600;text-align:{(align == "right" ? "left" : "right")}">{Html.Encode(value)}</td></tr>""";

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
        string? idempotencyKey = null,
        IReadOnlyList<(string Label, string Value)>? details = null,
        Tone tone = Tone.Default)
    {
        var rtl = IsArabic(lang);
        var dir = rtl ? "rtl" : "ltr";
        var htmlLang = rtl ? "ar" : "en";
        var align = rtl ? "right" : "left";
        var font = rtl
            ? "'Segoe UI',Tahoma,'Noto Naskh Arabic',Arial,sans-serif"
            : "'Segoe UI',Inter,-apple-system,Roboto,Helvetica,Arial,sans-serif";
        var accent = tone == Tone.Security ? "#D97706" : "#2E9E67";
        var accentSoft = tone == Tone.Security ? "#FFF7E6" : "#EAF6EF";
        var hasAction = !string.IsNullOrWhiteSpace(actionText) && !string.IsNullOrWhiteSpace(url);
        var brandTag = rtl ? "خطّط · نظّم · أنجز" : "Plan · Organize · Achieve";
        var fallbackLabel = rtl ? "إذا لم يعمل الزر، انسخ هذا الرابط والصقه في المتصفح:" : "If the button doesn't work, copy and paste this link into your browser:";
        var autoNote = rtl ? "هذه رسالة آلية من TaskFlow، يرجى عدم الرد عليها." : "This is an automated message from TaskFlow. Please do not reply.";
        var badge = tone == Tone.Security ? (rtl ? "تنبيه أمني" : "Security notice") : string.Empty;

        var badgeHtml = badge.Length == 0 ? string.Empty
            : $"""<div style="display:inline-block;background:{accentSoft};color:{accent};border:1px solid {accent};border-radius:999px;padding:4px 12px;font-size:12px;font-weight:700;margin-bottom:14px">{Html.Encode(badge)}</div>""";

        var actionBlock = !hasAction ? string.Empty : $"""
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 8px">
                  <tr>
                    <td bgcolor="{accent}" style="border-radius:10px;background:{accent}">
                      <a href="{Html.Encode(url!)}" target="_blank"
                         style="display:inline-block;padding:14px 28px;font-family:{font};font-size:16px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px">{Html.Encode(actionText!)}</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:18px 0 4px;color:#64748B;font-size:12px;line-height:1.6">{Html.Encode(fallbackLabel)}</p>
                <p style="margin:0 0 8px;font-size:12px;line-height:1.6;word-break:break-all"><a href="{Html.Encode(url!)}" target="_blank" style="color:{accent};text-decoration:underline">{Html.Encode(url!)}</a></p>
            """;

        var detailsBlock = details is { Count: > 0 }
            ? $"""
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 4px;background:{accentSoft};border-radius:10px">
                  <tr><td style="padding:6px 18px 10px">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                      {string.Join("\n                      ", details.Select(d => Row(d.Label, d.Value, align)))}
                    </table>
                  </td></tr>
                </table>
            """
            : string.Empty;

        var html = $"""
            <!DOCTYPE html>
            <html lang="{htmlLang}" dir="{dir}" xmlns="http://www.w3.org/1999/xhtml">
            <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <meta name="color-scheme" content="light only">
            <meta name="supported-color-schemes" content="light only">
            <title>{Html.Encode(subject)}</title>
            </head>
            <body style="margin:0;padding:0;background:#F3F6F4;-webkit-text-size-adjust:100%">
            <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px">
            {Html.Encode(intro.Length > 110 ? intro[..110] : intro)}
            </div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F3F6F4">
              <tr><td align="center" style="padding:28px 12px">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px">
                  <tr><td style="padding:0 4px 16px" align="center">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
                      <td style="background:#14573B;border-radius:10px;width:38px;height:38px;text-align:center;font-family:{font};font-size:22px;font-weight:800;color:#FFFFFF;line-height:38px">T</td>
                      <td style="padding:0 10px;font-family:{font};font-size:22px;font-weight:800;color:#0D2C26;letter-spacing:-.2px">TaskFlow</td>
                    </tr></table>
                  </td></tr>
                  <tr><td style="background:#FFFFFF;border:1px solid #DDE8E1;border-radius:16px;overflow:hidden">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr><td height="6" style="height:6px;line-height:6px;font-size:0;background:{accent}">&nbsp;</td></tr>
                      <tr><td style="padding:34px 32px 30px;font-family:{font};color:#1F2937;text-align:{align}" dir="{dir}">
                {badgeHtml}
                <h1 style="margin:0 0 14px;font-size:24px;line-height:1.3;font-weight:800;color:#0D2C26">{Html.Encode(heading)}</h1>
                <p style="margin:0 0 6px;font-size:16px;line-height:1.7;color:#334155">{Html.Encode(intro)}</p>
                {detailsBlock}
                {actionBlock}
                <p style="margin:22px 0 0;padding-top:18px;border-top:1px solid #E6EEE9;color:#64748B;font-size:13px;line-height:1.7">{Html.Encode(footer)}</p>
                      </td></tr>
                    </table>
                  </td></tr>
                  <tr><td align="center" dir="{dir}" style="padding:18px 8px 0;font-family:{font};color:#94A3B8;font-size:12px;line-height:1.7">
                    <div style="font-weight:700;color:#64748B">TaskFlow — {Html.Encode(brandTag)}</div>
                    <div>{Html.Encode(autoNote)}</div>
                  </td></tr>
                </table>
              </td></tr>
            </table>
            </body>
            </html>
            """;

        var textAction = hasAction ? $"\n\n{actionText}: {url}" : string.Empty;
        var textDetails = details is { Count: > 0 }
            ? "\n\n" + string.Join("\n", details.Select(d => $"{d.Label}: {d.Value}"))
            : string.Empty;
        var text = $"{heading}\n\n{intro}{textDetails}{textAction}\n\n{footer}\n\nTaskFlow — Plan · Organize · Achieve";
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
                "مراجعة الدعوة", url, $"تنتهي هذه الدعوة في {expiresAt:yyyy-MM-dd HH:mm} UTC وتُستخدم مرة واحدة.", lang,
                details: Details(("مساحة العمل", workspace), ("الدور", role), ("المُرسِل", inviter)))
            : Make(to, "WorkspaceInvitation", $"You are invited to {workspace} on TaskFlow", $"Join {workspace}",
                $"{inviter} invited you to join the workspace \"{workspace}\" as {role}.",
                "Review invitation", url, $"This invitation expires on {expiresAt:yyyy-MM-dd HH:mm} UTC and can be used once.", lang,
                details: Details(("Workspace", workspace), ("Role", role), ("Invited by", inviter)));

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
            "If this was not you, reset your password immediately and review your active sessions.", lang,
            details: Details(("When", $"{occurredAtUtc:yyyy-MM-dd HH:mm} UTC"), ("Network", ipPrefix)), tone: Tone.Security);

    public static EmailMessage SecurityAlertNewDevice(string to, string name, DateTime occurredAtUtc, string? userAgent, string? ipPrefix, string securityUrl, string? lang = null) =>
        Make(to, "SecurityAlertNewDevice", "TaskFlow security alert: new device sign-in", "New sign-in to your account",
            $"Hi {name}, a new sign-in to your TaskFlow account occurred on {occurredAtUtc:yyyy-MM-dd HH:mm} UTC" +
            (string.IsNullOrWhiteSpace(userAgent) ? "" : $" ({userAgent})") +
            (string.IsNullOrWhiteSpace(ipPrefix) ? "." : $" from network {ipPrefix}."),
            "Review security settings", securityUrl,
            "If you do not recognize this sign-in, change your password and sign out everywhere immediately.", lang,
            details: Details(("When", $"{occurredAtUtc:yyyy-MM-dd HH:mm} UTC"), ("Device", userAgent), ("Network", ipPrefix)), tone: Tone.Security);

    public static EmailMessage SecurityAlertPasswordChanged(string to, string name, DateTime occurredAtUtc, string securityUrl, string? lang = null) =>
        Make(to, "SecurityAlertPasswordChanged", "TaskFlow security alert: password changed", "Your password was changed",
            $"Hi {name}, the password for your TaskFlow account was changed on {occurredAtUtc:yyyy-MM-dd HH:mm} UTC.",
            "Review security settings", securityUrl,
            "If you did not make this change, reset your password immediately.", lang,
            details: Details(("When", $"{occurredAtUtc:yyyy-MM-dd HH:mm} UTC")), tone: Tone.Security);

    public static EmailMessage SecurityAlertEmailChangeOldAddress(string to, string name, string newEmailMasked, DateTime occurredAtUtc, string securityUrl, string? lang = null) =>
        Make(to, "SecurityAlertEmailChange", "TaskFlow security alert: e-mail change requested", "E-mail change requested",
            $"Hi {name}, a request was made on {occurredAtUtc:yyyy-MM-dd HH:mm} UTC to change your TaskFlow sign-in e-mail to {newEmailMasked}.",
            "Review security settings", securityUrl,
            "If you did not request this change, sign out everywhere and change your password immediately.", lang,
            details: Details(("When", $"{occurredAtUtc:yyyy-MM-dd HH:mm} UTC"), ("New e-mail", newEmailMasked)), tone: Tone.Security);

    public static EmailMessage SecurityAlertTwoFactorChanged(string to, string name, bool enabled, DateTime occurredAtUtc, string securityUrl, string? lang = null) =>
        Make(to, "SecurityAlertTwoFactor", $"TaskFlow security alert: two-factor authentication {(enabled ? "enabled" : "disabled")}",
            $"Two-factor authentication {(enabled ? "enabled" : "disabled")}",
            $"Hi {name}, two-factor authentication on your TaskFlow account was {(enabled ? "enabled" : "disabled")} on {occurredAtUtc:yyyy-MM-dd HH:mm} UTC.",
            "Review security settings", securityUrl,
            "If you did not make this change, secure your account immediately.", lang,
            details: Details(("When", $"{occurredAtUtc:yyyy-MM-dd HH:mm} UTC")), tone: Tone.Security);

    public static EmailMessage TestEmail(string to, string requestedBy, DateTime sentAtUtc, string? lang = null) =>
        Make(to, "TestEmail", "TaskFlow SMTP test e-mail", "SMTP configuration verified",
            $"This test e-mail was triggered by {requestedBy} on {sentAtUtc:yyyy-MM-dd HH:mm:ss} UTC to verify TaskFlow SMTP delivery.",
            null, null,
            "No action is required.", lang);
}
