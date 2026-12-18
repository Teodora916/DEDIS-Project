using LumiSave.Application.Interfaces;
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

    /// <summary>RSD has two decimal places in Stripe, so amounts are sent in para (1 RSD = 100).</summary>
    public static long ToMinorUnits(decimal amount) => (long)Math.Round(amount * 100m, MidpointRounding.AwayFromZero);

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
