namespace LumiSave.Application.Interfaces;

/// <summary>Sends email over SMTP (Mailpit locally). Failures are logged, never thrown: an email must not undo a payment.</summary>
public interface IEmailService
{
    Task SendAsync(EmailMessage message, CancellationToken ct = default);
}

public record EmailMessage(string To, string ToName, string Subject, string Html, string Text);
