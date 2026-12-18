using LumiSave.Application.Interfaces;
using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using MimeKit;

namespace LumiSave.Infrastructure.Services;

/// <summary>SMTP settings: the "Email" section. Locally Mailpit (no login); credentials only from .env or user secrets.</summary>
public class EmailOptions
{
    public const string Section = "Email";

    public string Host { get; set; } = string.Empty;
    public int Port { get; set; } = 1025;
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string FromAddress { get; set; } = "noreply@lumisave.rs";
    public string FromName { get; set; } = "LumiSave";
}

public class EmailService : IEmailService
{
    private readonly EmailOptions _options;
    private readonly ILogger<EmailService> _logger;

    public EmailService(IOptions<EmailOptions> options, ILogger<EmailService> logger)
    {
        _options = options.Value;
        _logger = logger;
    }

    public async Task SendAsync(EmailMessage message, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(_options.Host))
        {
            _logger.LogWarning("Email:Host is not set; email \"{Subject}\" to {To} was not sent", message.Subject, message.To);
            return;
        }

        var mime = new MimeMessage();
        mime.From.Add(new MailboxAddress(_options.FromName, _options.FromAddress));
        mime.To.Add(new MailboxAddress(message.ToName, message.To));
        mime.Subject = message.Subject;
        mime.Body = new BodyBuilder { HtmlBody = message.Html, TextBody = message.Text }.ToMessageBody();

        try
        {
            using var client = new SmtpClient();
            // Auto: TLS on 465, STARTTLS when the server offers it (Mailpit does not)
            await client.ConnectAsync(_options.Host, _options.Port, SecureSocketOptions.Auto, ct);
            if (!string.IsNullOrEmpty(_options.Username))
                await client.AuthenticateAsync(_options.Username, _options.Password, ct);
            await client.SendAsync(new SendRequest(mime), ct);
            await client.DisconnectAsync(true, ct);
            _logger.LogInformation("Email \"{Subject}\" sent to {To}", message.Subject, message.To);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogError(ex, "Email \"{Subject}\" to {To} could not be sent", message.Subject, message.To);
        }
    }
}
