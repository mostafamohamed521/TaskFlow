namespace TaskFlow.Api.Common.Options;

/// <summary>Bound from the <c>App</c> configuration section.</summary>
public sealed class AppUrlOptions
{
    public const string Section = "App";

    /// <summary>Base URL of the (separately hosted or same-origin) HTML frontend, used in e-mail links.</summary>
    public string FrontendBaseUrl { get; set; } = "http://localhost:5500";
    // Defaults match the pages in /frontend (served with the frontend folder as the web root).
    public string ConfirmEmailPath { get; set; } = "/pages/auth/email-verified.html";
    public string ResetPasswordPath { get; set; } = "/pages/auth/reset-password.html";
    public string ConfirmEmailChangePath { get; set; } = "/pages/auth/confirm-email-change.html";
    public string AcceptInvitationPath { get; set; } = "/pages/auth/accept-team-invitation.html";
    public string AcceptClientInvitationPath { get; set; } = "/pages/auth/accept-client-invitation.html";
    public string SecuritySettingsPath { get; set; } = "/pages/app/settings/security.html";
}

/// <summary>Bound from <c>Cors</c>.</summary>
public sealed class CorsSettings
{
    public const string Section = "Cors";
    public const string PolicyName = "TaskFlowFrontend";

    /// <summary>Exact origins (scheme+host+port). Wildcards are rejected at startup.</summary>
    public string[] AllowedOrigins { get; set; } = [];
}

/// <summary>Bound from <c>Security</c>.</summary>
public sealed class SecuritySettings
{
    public const string Section = "Security";

    public bool RequireConfirmedEmail { get; set; } = true;

    /// <summary><c>Always</c> (default, production) or <c>SameAsRequest</c> (local http development / tests).</summary>
    public string CookieSecurePolicy { get; set; } = "Always";

    /// <summary><c>Lax</c> (same-site deployments) / <c>Strict</c> / <c>None</c> (cross-site; requires HTTPS).</summary>
    public string CookieSameSite { get; set; } = "Lax";

    public int SessionHours { get; set; } = 8;
    public int RememberMeDays { get; set; } = 14;
    public int RememberDeviceDays { get; set; } = 30;
    public int SessionAbsoluteMaxDays { get; set; } = 30;

    public int PasswordMinLength { get; set; } = 12;
    public bool CheckBreachedPasswords { get; set; } = true;
    public bool ProgressiveDelayEnabled { get; set; } = true;

    public int AuthRequestsPerMinute { get; set; } = 10;
    public int AuthAccountRequestsPerMinute { get; set; } = 10;
    public int GlobalRequestsPerMinute { get; set; } = 600;

    public int LockoutMaxAttempts { get; set; } = 5;
    public int LockoutMinutes { get; set; } = 15;
    public int AuditLogRetentionDays { get; set; } = 90;

    public CaptchaSettings Captcha { get; set; } = new();

    /// <summary>Behind a reverse proxy, honour X-Forwarded-For / X-Forwarded-Proto.</summary>
    public bool UseForwardedHeaders { get; set; }

    /// <summary>IP addresses of trusted reverse proxies (loopback is always trusted).</summary>
    public string[] KnownProxies { get; set; } = [];

    /// <summary>Optional directory for persisted Data Protection keys (required for multi-instance deployments).</summary>
    public string? DataProtectionKeysPath { get; set; }
}

public sealed class CaptchaSettings
{
    public bool Enabled { get; set; }
    public string Provider { get; set; } = "Turnstile";
    public string? SiteKey { get; set; }
    public string? SecretKey { get; set; }
    public int FailedAttemptsThreshold { get; set; } = 3;
}

/// <summary>Bound from <c>Auth:Google</c>. Disabled by default; secrets come from user-secrets / env vars.</summary>
public sealed class GoogleAuthSettings
{
    public const string Section = "Auth:Google";
    public bool Enabled { get; set; }
    public string? ClientId { get; set; }
    public string? ClientSecret { get; set; }
}

/// <summary>Bound from <c>Invitations</c>.</summary>
public sealed class InvitationSettings
{
    public const string Section = "Invitations";
    public int WorkspaceInvitationDays { get; set; } = 7;
    public int ClientInvitationDays { get; set; } = 7;
}

/// <summary>Bound from <c>FileStorage</c>.</summary>
public sealed class FileStorageSettings
{
    public const string Section = "FileStorage";

    /// <summary>Root folder for private uploads. Relative paths resolve against the content root. Never inside wwwroot.</summary>
    public string RootPath { get; set; } = "App_Data/uploads";
    public long MaxFileBytes { get; set; } = 20 * 1024 * 1024;
    public long MaxImageBytes { get; set; } = 5 * 1024 * 1024;
    public long MaxWorkspaceStorageBytes { get; set; } = 500L * 1024 * 1024;
    public long MaxUserStorageBytes { get; set; } = 100L * 1024 * 1024;
}

/// <summary>Bound from <c>Email</c>.</summary>
public sealed class EmailSettings
{
    public const string Section = "Email";

    /// <summary><c>Smtp</c>, <c>DevelopmentSink</c> (writes masked log line + local file, never sends) or <c>Disabled</c>.</summary>
    public string Mode { get; set; } = "DevelopmentSink";
    public string FromAddress { get; set; } = "no-reply@taskflow.local";
    public string FromName { get; set; } = "TaskFlow";
    public string? DevSinkDirectory { get; set; } = "App_Data/dev-emails";
    public SmtpSettings Smtp { get; set; } = new();
}

public sealed class SmtpSettings
{
    public string? Host { get; set; }
    public int Port { get; set; } = 587;
    public bool EnableSsl { get; set; } = true;
    public string? Username { get; set; }
    public string? Password { get; set; }
    public int TimeoutSeconds { get; set; } = 15;
    public int MaxRetries { get; set; } = 5;
}

/// <summary>Bound from <c>Database</c>.</summary>
public sealed class DatabaseSettings
{
    public const string Section = "Database";
    public bool ApplyMigrationsOnStartup { get; set; }
}

/// <summary>Bound from <c>Seed</c>. The demo password must come from an environment variable / user-secret.</summary>
public sealed class SeedSettings
{
    public const string Section = "Seed";
    public bool Enabled { get; set; }
    public string? DemoPassword { get; set; }
}
