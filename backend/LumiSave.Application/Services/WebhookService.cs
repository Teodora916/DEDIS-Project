using LumiSave.Application.Emails;
using LumiSave.Application.Interfaces;
using LumiSave.Domain.Entities;
using LumiSave.Domain.Enums;
using LumiSave.Domain.Interfaces;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;

namespace LumiSave.Application.Services;

/// <summary>
/// Stripe webhooks: the only place where an order becomes Paid (NFR-04). Every event is verified first;
/// processing is idempotent, so Stripe may deliver an event more than once.
/// </summary>
public interface IWebhookService
{
    Task HandleStripeEventAsync(string payload, string signatureHeader, CancellationToken ct = default);
}

public class WebhookService : IWebhookService
{
    private readonly IStripeService _stripe;
    private readonly IOrderRepository _orders;
    private readonly IStripeTransactionRepository _transactions;
    private readonly IProductRepository _products;
    private readonly ICartRepository _cart;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IEmailService _email;
    private readonly UserManager<ApplicationUser> _users;
    private readonly CheckoutUrls _urls;
    private readonly ILogger<WebhookService> _logger;

    public WebhookService(
        IStripeService stripe,
        IOrderRepository orders,
        IStripeTransactionRepository transactions,
        IProductRepository products,
        ICartRepository cart,
        IUnitOfWork unitOfWork,
        IEmailService email,
        UserManager<ApplicationUser> users,
        CheckoutUrls urls,
        ILogger<WebhookService> logger)
    {
        _stripe = stripe;
        _orders = orders;
        _transactions = transactions;
        _products = products;
        _cart = cart;
        _unitOfWork = unitOfWork;
        _email = email;
        _users = users;
        _urls = urls;
        _logger = logger;
    }

    public async Task HandleStripeEventAsync(string payload, string signatureHeader, CancellationToken ct = default)
    {
        var stripeEvent = _stripe.ParseWebhookEvent(payload, signatureHeader);

        if (await _transactions.ExistsByEventIdAsync(stripeEvent.Id, ct))
        {
            _logger.LogInformation("Stripe event {EventId} was already processed, skipping", stripeEvent.Id);
            return;
        }

        switch (stripeEvent.Type)
        {
            // Card payments are paid at completion; delayed methods report later through async_payment_succeeded
            case "checkout.session.completed":
            case "checkout.session.async_payment_succeeded":
                if (stripeEvent.Session is { PaymentStatus: "paid" } paid)
                    await MarkPaidAsync(stripeEvent.Id, paid, payload, ct);
                else
                    _logger.LogInformation("Checkout session {SessionId} completed without payment yet", stripeEvent.Session?.SessionId);
                break;

            // The customer never paid: a failed card alone does not end the session, the customer can retry
            case "checkout.session.expired":
            case "checkout.session.async_payment_failed":
                if (stripeEvent.Session is { } unpaid)
                    await CancelAsync(unpaid, ct);
                break;

            default:
                _logger.LogDebug("Stripe event {Type} is not used", stripeEvent.Type);
                break;
        }
    }

    private async Task MarkPaidAsync(string eventId, StripeSessionData session, string payload, CancellationToken ct)
    {
        var order = await FindOrderAsync(session, ct);
        if (order is null) return;

        if (order.Status != OrderStatus.Pending)
        {
            _logger.LogInformation("Order {OrderId} is already {Status}, payment event {EventId} ignored", order.Id, order.Status, eventId);
            return;
        }

        // The amount Stripe collected must be the order total, in the shop's currency
        if (session.AmountTotal != IStripeService.ToMinorUnits(order.TotalAmount)
            || !string.Equals(session.Currency, "rsd", StringComparison.OrdinalIgnoreCase))
        {
            _logger.LogError(
                "Order {OrderId}: Stripe collected {Amount} {Currency} but the order total is {Total} RSD. Left as Pending for a manual check.",
                order.Id, session.AmountTotal, session.Currency, order.TotalAmount);
            return;
        }

        var receiptUrl = session.PaymentIntentId is { } intentId ? await _stripe.GetReceiptUrlAsync(intentId, ct) : null;

        await _unitOfWork.ExecuteInTransactionAsync(async token =>
        {
            await _transactions.AddAsync(new StripeTransaction
            {
                OrderId = order.Id,
                StripeEventId = eventId,
                StripeSessionId = session.SessionId,
                PaymentIntentId = session.PaymentIntentId ?? string.Empty,
                Amount = order.TotalAmount,
                Currency = "rsd",
                Status = "succeeded",
                ReceiptUrl = receiptUrl,
                CustomerEmail = session.CustomerEmail,
                RawWebhookPayload = payload
            }, token);

            order.Status = OrderStatus.Paid;
            order.StripePaymentIntentId = session.PaymentIntentId;
            order.UpdatedAt = DateTime.UtcNow;
            await _orders.UpdateAsync(order, token);

            foreach (var item in order.Items)
            {
                if (!await _products.DecreaseStockAsync(item.ProductId, item.Quantity, token))
                    _logger.LogWarning("Order {OrderId}: product {ProductId} was oversold, its stock is now 0", order.Id, item.ProductId);
            }

            await _cart.ClearAsync(order.UserId, token);
        }, ct);

        _logger.LogInformation("Order {OrderId} paid ({Total} RSD), Stripe event {EventId}", order.Id, order.TotalAmount, eventId);

        // Only after the payment is stored: a mail problem must not undo it, and a retried event never resends it
        var user = await _users.FindByIdAsync(order.UserId.ToString());
        var to = user?.Email ?? session.CustomerEmail;
        if (to is not null)
            await _email.SendAsync(EmailTemplates.OrderConfirmation(order, to, _urls.Order(order.Id)), ct);
    }

    private async Task CancelAsync(StripeSessionData session, CancellationToken ct)
    {
        var order = await FindOrderAsync(session, ct);
        if (order is not { Status: OrderStatus.Pending }) return;

        order.Status = OrderStatus.Cancelled;
        order.UpdatedAt = DateTime.UtcNow;
        await _orders.UpdateAsync(order, ct);
        _logger.LogInformation("Order {OrderId} cancelled: checkout session {SessionId} ended unpaid", order.Id, session.SessionId);
    }

    /// <summary>The order the session was created for; events for other sessions on the same Stripe account are ignored.</summary>
    private async Task<Order?> FindOrderAsync(StripeSessionData session, CancellationToken ct)
    {
        var order = Guid.TryParse(session.OrderId, out var orderId) ? await _orders.GetWithItemsAsync(orderId, ct) : null;
        if (order is null || order.StripeSessionId != session.SessionId)
        {
            _logger.LogWarning("Stripe session {SessionId} does not belong to any order, event ignored", session.SessionId);
            return null;
        }
        return order;
    }
}
