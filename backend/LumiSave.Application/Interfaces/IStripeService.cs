namespace LumiSave.Application.Interfaces;

/// <summary>
/// Stripe behind an interface, so the Application layer does not depend on the Stripe SDK.
/// Only test-mode keys are accepted (NFR-03).
/// </summary>
public interface IStripeService
{
    /// <summary>Creates a hosted Checkout session for one order; amounts are in RSD and already include VAT.</summary>
    Task<StripeCheckoutSession> CreateCheckoutSessionAsync(StripeCheckoutRequest request, CancellationToken ct = default);

    /// <summary>
    /// Verifies the Stripe-Signature header against the webhook secret and reads the event.
    /// Throws WebhookSignatureException when the signature is missing, wrong or too old.
    /// </summary>
    StripeWebhookEvent ParseWebhookEvent(string payload, string signatureHeader);

    /// <summary>Link to Stripe's receipt for a payment, or null when it cannot be fetched (best effort).</summary>
    Task<string?> GetReceiptUrlAsync(string paymentIntentId, CancellationToken ct = default);

    /// <summary>
    /// Refunds part or all of a payment (FR-17). The idempotency key makes a repeated call (double click, retry)
    /// return the same refund instead of refunding twice. Throws ConflictException when Stripe refuses.
    /// </summary>
    Task<StripeRefund> RefundAsync(string paymentIntentId, decimal amount, string reason, string idempotencyKey, CancellationToken ct = default);

    /// <summary>Converts an amount in RSD to the minor unit Stripe uses (para).</summary>
    static long ToMinorUnits(decimal amount) => (long)Math.Round(amount * 100m, MidpointRounding.AwayFromZero);
}

/// <summary>Stripe's refund reasons.</summary>
public static class RefundReasons
{
    public static readonly string[] All = ["requested_by_customer", "duplicate", "fraudulent"];
}

/// <summary>A refund as Stripe created it; Amount in RSD, Status succeeded or pending (test mode: succeeded).</summary>
public record StripeRefund(string Id, decimal Amount, string Status);

public record StripeLineItem(string Name, string? ImageUrl, decimal UnitPrice, int Quantity);

public record StripeCheckoutRequest(
    Guid OrderId,
    string CustomerEmail,
    IReadOnlyList<StripeLineItem> Items,
    decimal ShippingCost,
    string SuccessUrl,
    string CancelUrl);

public record StripeCheckoutSession(string Id, string Url);

/// <summary>A verified webhook event; Session is set for checkout.session.* events.</summary>
public record StripeWebhookEvent(string Id, string Type, StripeSessionData? Session);

public record StripeSessionData(
    string SessionId,
    string? OrderId,
    string? PaymentIntentId,
    /// <summary>"paid", "unpaid" or "no_payment_required".</summary>
    string PaymentStatus,
    long? AmountTotal,
    string? Currency,
    string? CustomerEmail);

/// <summary>Where Stripe sends the customer back to; built from Frontend:BaseUrl.</summary>
public record CheckoutUrls(string FrontendBaseUrl)
{
    public string Success(Guid orderId) => $"{FrontendBaseUrl.TrimEnd('/')}/checkout/success?order={orderId}";
    public string Cancel => $"{FrontendBaseUrl.TrimEnd('/')}/checkout?cancelled=1";
    public string Order(Guid orderId) => $"{FrontendBaseUrl.TrimEnd('/')}/orders/{orderId}";
}
