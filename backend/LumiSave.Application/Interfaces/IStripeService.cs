namespace LumiSave.Application.Interfaces;

/// <summary>
/// Stripe behind an interface, so the Application layer does not depend on the Stripe SDK.
/// Only test-mode keys are accepted (NFR-03).
/// </summary>
public interface IStripeService
{
    /// <summary>Creates a hosted Checkout session for one order; amounts are in RSD and already include VAT.</summary>
    Task<StripeCheckoutSession> CreateCheckoutSessionAsync(StripeCheckoutRequest request, CancellationToken ct = default);
}

public record StripeLineItem(string Name, string? ImageUrl, decimal UnitPrice, int Quantity);

public record StripeCheckoutRequest(
    Guid OrderId,
    string CustomerEmail,
    IReadOnlyList<StripeLineItem> Items,
    decimal ShippingCost,
    string SuccessUrl,
    string CancelUrl);

public record StripeCheckoutSession(string Id, string Url);

/// <summary>Where Stripe sends the customer back to; built from Frontend:BaseUrl.</summary>
public record CheckoutUrls(string FrontendBaseUrl)
{
    public string Success(Guid orderId) => $"{FrontendBaseUrl.TrimEnd('/')}/checkout/success?order={orderId}";
    public string Cancel => $"{FrontendBaseUrl.TrimEnd('/')}/checkout?cancelled=1";
}
