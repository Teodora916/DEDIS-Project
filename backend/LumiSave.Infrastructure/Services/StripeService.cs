using LumiSave.Application.Interfaces;
using LumiSave.Domain.Exceptions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Stripe;
using Stripe.Checkout;

namespace LumiSave.Infrastructure.Services;

/// <summary>Stripe settings: the "Stripe" section, filled from .env (Compose) or user secrets, never committed.</summary>
public class StripeOptions
{
    public const string Section = "Stripe";

    public string SecretKey { get; set; } = string.Empty;
    public string WebhookSecret { get; set; } = string.Empty;
    public string Currency { get; set; } = "rsd";
}

public class StripeService : IStripeService
{
    private readonly StripeOptions _options;
    private readonly ILogger<StripeService> _logger;
    private StripeClient? _client;

    public StripeService(IOptions<StripeOptions> options, ILogger<StripeService> logger)
    {
        _options = options.Value;
        _logger = logger;
    }

    public async Task<StripeCheckoutSession> CreateCheckoutSessionAsync(StripeCheckoutRequest request, CancellationToken ct = default)
    {
        var orderId = request.OrderId.ToString();
        var options = new SessionCreateOptions
        {
            Mode = "payment",
            CustomerEmail = request.CustomerEmail,
            ClientReferenceId = orderId,
            SuccessUrl = request.SuccessUrl,
            CancelUrl = request.CancelUrl,
            Metadata = new Dictionary<string, string> { ["order_id"] = orderId },
            // Lets a failed-payment event be traced back to the order as well
            PaymentIntentData = new SessionPaymentIntentDataOptions
            {
                Metadata = new Dictionary<string, string> { ["order_id"] = orderId }
            },
            LineItems = request.Items.Select(i => new SessionLineItemOptions
            {
                Quantity = i.Quantity,
                PriceData = new SessionLineItemPriceDataOptions
                {
                    Currency = _options.Currency,
                    UnitAmount = ToMinorUnits(i.UnitPrice),
                    ProductData = new SessionLineItemPriceDataProductDataOptions
                    {
                        Name = i.Name,
                        // Stripe only accepts absolute https image links
                        Images = i.ImageUrl is { } url && url.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
                            ? [url]
                            : null
                    }
                }
            }).ToList()
        };

        if (request.ShippingCost > 0)
        {
            options.ShippingOptions =
            [
                new SessionShippingOptionOptions
                {
                    ShippingRateData = new SessionShippingOptionShippingRateDataOptions
                    {
                        Type = "fixed_amount",
                        DisplayName = "Delivery",
                        FixedAmount = new SessionShippingOptionShippingRateDataFixedAmountOptions
                        {
                            Amount = ToMinorUnits(request.ShippingCost),
                            Currency = _options.Currency
                        }
                    }
                }
            ];
        }

        var session = await new SessionService(Client).CreateAsync(options, cancellationToken: ct);
        _logger.LogInformation("Stripe Checkout session {SessionId} created for order {OrderId}", session.Id, orderId);
        return new StripeCheckoutSession(session.Id, session.Url);
    }

    public StripeWebhookEvent ParseWebhookEvent(string payload, string signatureHeader)
    {
        if (string.IsNullOrWhiteSpace(_options.WebhookSecret))
        {
            _logger.LogError("Stripe:WebhookSecret is not set, so no webhook can be verified. Add STRIPE_WEBHOOK_SECRET to .env.");
            throw new WebhookSignatureException("Webhook secret is not configured.");
        }
        if (string.IsNullOrWhiteSpace(signatureHeader))
            throw new WebhookSignatureException("Missing Stripe-Signature header.");

        Event stripeEvent;
        try
        {
            // Checks the HMAC signature and rejects events older than five minutes (replays)
            stripeEvent = EventUtility.ConstructEvent(payload, signatureHeader, _options.WebhookSecret,
                throwOnApiVersionMismatch: false);
        }
        catch (StripeException ex)
        {
            throw new WebhookSignatureException($"Invalid Stripe signature: {ex.Message}");
        }

        var session = stripeEvent.Data?.Object is Session s
            ? new StripeSessionData(
                s.Id,
                s.Metadata?.GetValueOrDefault("order_id") ?? s.ClientReferenceId,
                s.PaymentIntentId,
                s.PaymentStatus,
                s.AmountTotal,
                s.Currency,
                s.CustomerDetails?.Email ?? s.CustomerEmail)
            : null;

        return new StripeWebhookEvent(stripeEvent.Id, stripeEvent.Type, session);
    }

    public async Task<string?> GetReceiptUrlAsync(string paymentIntentId, CancellationToken ct = default)
    {
        try
        {
            var intent = await new PaymentIntentService(Client).GetAsync(paymentIntentId,
                new PaymentIntentGetOptions { Expand = ["latest_charge"] }, cancellationToken: ct);
            return intent.LatestCharge?.ReceiptUrl;
        }
        catch (StripeException ex)
        {
            _logger.LogWarning("Receipt for payment {PaymentIntentId} could not be fetched: {Message}", paymentIntentId, ex.Message);
            return null;
        }
    }

    public async Task<StripeRefund> RefundAsync(
        string paymentIntentId, decimal amount, string reason, string idempotencyKey, CancellationToken ct = default)
    {
        try
        {
            var refund = await new RefundService(Client).CreateAsync(
                new RefundCreateOptions
                {
                    PaymentIntent = paymentIntentId,
                    Amount = ToMinorUnits(amount),
                    Reason = reason
                },
                new RequestOptions { IdempotencyKey = idempotencyKey },
                ct);

            if (refund.Status is "failed" or "canceled")
                throw new ConflictException($"Stripe could not complete the refund (status {refund.Status}).");

            _logger.LogInformation("Refund {RefundId} of {Amount} RSD for payment {PaymentIntentId} ({Status})",
                refund.Id, amount, paymentIntentId, refund.Status);
            return new StripeRefund(refund.Id, refund.Amount / 100m, refund.Status);
        }
        catch (StripeException ex)
        {
            _logger.LogWarning("Refund for payment {PaymentIntentId} was refused: {Message}", paymentIntentId, ex.Message);
            throw new ConflictException($"Stripe refused the refund: {ex.StripeError?.Message ?? ex.Message}");
        }
    }

    /// <summary>RSD has two decimal places in Stripe, so amounts are sent in para (1 RSD = 100).</summary>
    private static long ToMinorUnits(decimal amount) => IStripeService.ToMinorUnits(amount);

    private StripeClient Client => _client ??= CreateClient();

    private StripeClient CreateClient()
    {
        var key = _options.SecretKey;
        if (string.IsNullOrWhiteSpace(key))
            throw new InvalidOperationException("Stripe:SecretKey is not set. Add STRIPE_SECRET_KEY to .env (see .env.example).");
        if (!key.StartsWith("sk_test_", StringComparison.Ordinal) && !key.StartsWith("rk_test_", StringComparison.Ordinal))
            throw new InvalidOperationException("Only Stripe test-mode keys are allowed (sk_test_...).");
        return new StripeClient(key);
    }
}
