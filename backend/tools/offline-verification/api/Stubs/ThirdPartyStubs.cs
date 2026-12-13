// Signature-only stubs for NuGet packages that are unreachable offline (MailKit, MimeKit, Konscious, Otp.NET). They throw if executed.
namespace MailKit.Security { public enum SecureSocketOptions { None, Auto, SslOnConnect, StartTls, StartTlsWhenAvailable } }
namespace MailKit.Net.Smtp
{
    public class SmtpClient : System.IDisposable
    {
        public int Timeout { get; set; }
        public bool CheckCertificateRevocation { get; set; }
        public System.Threading.Tasks.Task ConnectAsync(string host, int port, MailKit.Security.SecureSocketOptions o, System.Threading.CancellationToken ct = default) => throw new System.NotSupportedException();
        public System.Threading.Tasks.Task AuthenticateAsync(string user, string password, System.Threading.CancellationToken ct = default) => throw new System.NotSupportedException();
        public System.Threading.Tasks.Task<string> SendAsync(MimeKit.MimeMessage m, System.Threading.CancellationToken ct = default) => throw new System.NotSupportedException();
        public System.Threading.Tasks.Task NoOpAsync(System.Threading.CancellationToken ct = default) => throw new System.NotSupportedException();
        public System.Threading.Tasks.Task DisconnectAsync(bool quit, System.Threading.CancellationToken ct = default) => throw new System.NotSupportedException();
        public void Dispose() { }
    }
}
namespace MimeKit
{
    public class InternetAddress { }
    public class MailboxAddress : InternetAddress
    {
        public MailboxAddress(string name, string address) { }
        public static MailboxAddress Parse(string text) => throw new System.NotSupportedException();
    }
    public class InternetAddressList { public void Add(InternetAddress a) { } }
    public class MimeEntity { }
    public class MimeMessage
    {
        public InternetAddressList From { get; } = new();
        public InternetAddressList To { get; } = new();
        public string? Subject { get; set; }
        public MimeEntity? Body { get; set; }
    }
    public class BodyBuilder
    {
        public string? HtmlBody { get; set; }
        public string? TextBody { get; set; }
        public MimeEntity ToMessageBody() => throw new System.NotSupportedException();
    }
}
namespace Konscious.Security.Cryptography
{
    public sealed class Argon2id : System.IDisposable
    {
        public Argon2id(byte[] password) { }
        public byte[]? Salt { get; set; }
        public int MemorySize { get; set; }
        public int Iterations { get; set; }
        public int DegreeOfParallelism { get; set; }
        public byte[] GetBytes(int length) => throw new System.NotSupportedException();
        public void Dispose() { }
    }
}
namespace OtpNet
{
    public static class Base32Encoding { public static byte[] ToBytes(string input) => throw new System.NotSupportedException(); public static string ToString(byte[] input) => throw new System.NotSupportedException(); }
    public class VerificationWindow { public VerificationWindow(int previous = 0, int future = 0) { } }
    public class Totp { public Totp(byte[] secret) { } public string ComputeTotp(System.DateTime? t = null) => throw new System.NotSupportedException(); public bool VerifyTotp(string totp, out long timeStepMatched, VerificationWindow? window = null) => throw new System.NotSupportedException(); }
    public static class KeyGeneration { public static byte[] GenerateRandomKey(int length = 20) => throw new System.NotSupportedException(); }
}
namespace Microsoft.AspNetCore.Authentication.OpenIdConnect
{
    public class OpenIdConnectOptions : Microsoft.AspNetCore.Authentication.RemoteAuthenticationOptions
    {
        public string? Authority { get; set; }
        public string? ClientId { get; set; }
        public string? ClientSecret { get; set; }
        public string? ResponseType { get; set; }
        public bool UsePkce { get; set; }
        public bool SaveTokens { get; set; }
        public bool GetClaimsFromUserInfoEndpoint { get; set; }
        public System.Collections.Generic.ICollection<string> Scope { get; } = new System.Collections.Generic.List<string>();
        public string? SignInScheme { get; set; }
    }
}
namespace Microsoft.Extensions.DependencyInjection
{
    public static class OpenIdConnectExtensions
    {
        public static Microsoft.AspNetCore.Authentication.AuthenticationBuilder AddOpenIdConnect(this Microsoft.AspNetCore.Authentication.AuthenticationBuilder b, string scheme, System.Action<Microsoft.AspNetCore.Authentication.OpenIdConnect.OpenIdConnectOptions> configure) => throw new System.NotSupportedException();
    }
}
