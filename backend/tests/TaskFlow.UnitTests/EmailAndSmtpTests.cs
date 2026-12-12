using System.Buffers;
using System.Net;
using System.Net.Sockets;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using SmtpServer;
using SmtpServer.ComponentModel;
using SmtpServer.Protocol;
using SmtpServer.Storage;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Infrastructure.Email;

namespace TaskFlow.UnitTests;

public class EmailAndSmtpTests
{
    private static int GetFreeTcpPort()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        return ((IPEndPoint)listener.LocalEndpoint).Port;
    }

    private sealed class CapturingMessageStore : MessageStore
    {
        public List<(string From, string[] To, string Raw)> Messages { get; } = [];

        public override Task<SmtpResponse> SaveAsync(
            ISessionContext context,
            IMessageTransaction transaction,
            ReadOnlySequence<byte> buffer,
            CancellationToken cancellationToken)
        {
            var text = System.Text.Encoding.UTF8.GetString(buffer.ToArray());
            var from = transaction.From.User + "@" + transaction.From.Host;
            var to = transaction.To.Select(t => t.User + "@" + t.Host).ToArray();
            Messages.Add((from, to, text));
            return Task.FromResult(SmtpResponse.Ok);
        }
    }

    [Fact]
    public async Task MailKit_transport_sends_html_and_text_to_smtp_server_and_checks_connectivity()
    {
        var port = GetFreeTcpPort();
        var store = new CapturingMessageStore();
        var options = new SmtpServerOptionsBuilder()
            .ServerName("localhost")
            .Endpoint(e => e.Port(port, isSecure: false))
            .Build();
        var sp = new ServiceProvider();
        sp.Add(store);

        var server = new SmtpServer.SmtpServer(options, sp);
        using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        var serverTask = server.StartAsync(cts.Token);

        try
        {
            var settings = Options.Create(new EmailSettings
            {
                Mode = "Smtp",
                FromAddress = "noreply@taskflow.local",
                FromName = "TaskFlow",
                Smtp = new SmtpSettings
                {
                    Host = "127.0.0.1",
                    Port = port,
                    EnableSsl = false,
                    TimeoutSeconds = 10
                }
            });

            var transport = new MailKitSmtpTransport(settings, NullLogger<MailKitSmtpTransport>.Instance);
            var check = await transport.CheckConnectivityAsync(cts.Token);
            Assert.True(check.Ok, check.Message);

            var msg = EmailTemplates.ConfirmEmail("user@example.com", "Mona <script>alert(1)</script>", "http://localhost:5500/verify?token=abc");
            await transport.SendImmediateAsync(msg, cts.Token);

            Assert.Single(store.Messages);
            var captured = store.Messages[0];
            Assert.Equal("noreply@taskflow.local", captured.From);
            Assert.Contains("user@example.com", captured.To);
            Assert.Contains("Confirm your TaskFlow account", captured.Raw);
            Assert.Contains("http://localhost:5500/verify?token=abc", captured.Raw);
            Assert.Contains("&lt;script&gt;", captured.Raw);
            var htmlPart = captured.Raw.Split("Content-Type: text/html", StringSplitOptions.None)[1];
            Assert.DoesNotContain("<script>", htmlPart);
        }
        finally
        {
            server.Shutdown();
            await Task.WhenAny(serverTask, Task.Delay(1000));
        }
    }

    [Fact]
    public void Email_templates_encode_dynamic_values_and_support_arabic_rtl()
    {
        var xss = "<img src=x onerror=alert(1)>";
        var en = EmailTemplates.WorkspaceInvitation("a@b.co", xss, "WS & Co", "Admin", "https://app.local/inv?t=1", new DateTime(2026, 12, 31, 12, 0, 0, DateTimeKind.Utc));
        Assert.Equal("WorkspaceInvitation", en.TemplateName);
        Assert.DoesNotContain("<img", en.HtmlBody);
        Assert.Contains("&lt;img", en.HtmlBody);
        Assert.Contains("WS &amp; Co", en.HtmlBody);
        Assert.Contains("https://app.local/inv?t=1", en.TextBody);

        var ar = EmailTemplates.Welcome("a@b.co", "أحمد", "https://app.local/index.html", "ar");
        Assert.Contains("dir=\"rtl\"", ar.HtmlBody);
        Assert.Contains("lang=\"ar\"", ar.HtmlBody);

        var alert = EmailTemplates.SecurityAlertLockout("a@b.co", "Mona", DateTime.UtcNow, "192.0.2.*", "https://app.local/reset");
        Assert.Equal("SecurityAlertLockout", alert.TemplateName);
        Assert.Contains("192.0.2.*", alert.TextBody);
    }

    [Fact]
    public void Outbox_backoff_grows_monotonically()
    {
        Assert.True(EmailOutboxProcessor.BackoffForAttempt(1) < EmailOutboxProcessor.BackoffForAttempt(2));
        Assert.True(EmailOutboxProcessor.BackoffForAttempt(2) < EmailOutboxProcessor.BackoffForAttempt(3));
        Assert.True(EmailOutboxProcessor.BackoffForAttempt(3) < EmailOutboxProcessor.BackoffForAttempt(4));
    }

    [Fact]
    public void MailKit_resolves_expected_tls_modes_for_gmail_ports()
    {
        Assert.Equal(MailKit.Security.SecureSocketOptions.StartTls, MailKitSmtpTransport.ResolveSocketOptions(new SmtpSettings { Port = 587, EnableSsl = true }));
        Assert.Equal(MailKit.Security.SecureSocketOptions.SslOnConnect, MailKitSmtpTransport.ResolveSocketOptions(new SmtpSettings { Port = 465, EnableSsl = true }));
        Assert.Equal(MailKit.Security.SecureSocketOptions.None, MailKitSmtpTransport.ResolveSocketOptions(new SmtpSettings { Port = 25, EnableSsl = false }));
    }
}
