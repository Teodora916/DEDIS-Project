using LumiSave.Application.Calculation;
using LumiSave.Application.DTOs.Admin;
using LumiSave.Application.DTOs.Common;
using LumiSave.Application.Emails;
using LumiSave.Application.Interfaces;
using LumiSave.Application.Mappings;
using LumiSave.Domain.Entities;
using LumiSave.Domain.Enums;
using LumiSave.Domain.Exceptions;
using LumiSave.Domain.Interfaces;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;

namespace LumiSave.Application.Services;

/// <summary>
/// Payments and refunds (FR-16). Payments are recorded only by the verified webhook; here they are listed and
/// refunded through Stripe (test mode). An order becomes Refunded only when its whole payment is refunded.
/// </summary>
public interface IAdminPaymentService
{
    Task<AdminPaymentsDto> GetPaymentsAsync(AdminPaymentQueryDto query, CancellationToken ct = default);
    Task<AdminOrderDetailDto> RefundAsync(Guid orderId, RefundOrderDto dto, CancellationToken ct = default);
}

public class AdminPaymentService : IAdminPaymentService
{
    private readonly IStripeTransactionRepository _payments;
    private readonly IOrderRepository _orders;
    private readonly IProductRepository _products;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IStripeService _stripe;
    private readonly IEmailService _email;
    private readonly UserManager<ApplicationUser> _users;
    private readonly CheckoutUrls _urls;
    private readonly TimeProvider _time;
    private readonly ILogger<AdminPaymentService> _logger;

    public AdminPaymentService(
        IStripeTransactionRepository payments,
        IOrderRepository orders,
        IProductRepository products,
        IUnitOfWork unitOfWork,
        IStripeService stripe,
        IEmailService email,
        UserManager<ApplicationUser> users,
        CheckoutUrls urls,
        TimeProvider time,
        ILogger<AdminPaymentService> logger)
    {
        _payments = payments;
        _orders = orders;
        _products = products;
        _unitOfWork = unitOfWork;
        _stripe = stripe;
        _email = email;
        _users = users;
        _urls = urls;
        _time = time;
        _logger = logger;
    }

    public async Task<AdminPaymentsDto> GetPaymentsAsync(AdminPaymentQueryDto q, CancellationToken ct = default)
    {
        var page = await _payments.GetAdminPagedAsync(new PaymentQuery(
            Page: q.Page,
            PageSize: q.PageSize,
            State: string.IsNullOrWhiteSpace(q.State) ? null : Enum.Parse<PaymentState>(q.State, ignoreCase: true),
            Search: q.Search,
            FromUtc: q.From is { } from ? ShopTime.StartOfDayUtc(from) : null,
            ToUtc: q.To is { } to ? ShopTime.StartOfDayUtc(to.AddDays(1)) : null), ct);

        return new AdminPaymentsDto
        {
            Payments = new PagedResultDto<AdminPaymentRowDto>
            {
                Items = page.Items.Select(t => t.ToAdminRowDto()).ToList(),
                TotalCount = page.Total,
                Page = q.Page,
                PageSize = q.PageSize
            },
            Count = page.Total,
            GrossAmount = page.Gross,
            RefundedAmount = page.Refunded,
            NetAmount = page.Gross - page.Refunded
        };
    }

    public async Task<AdminOrderDetailDto> RefundAsync(Guid orderId, RefundOrderDto dto, CancellationToken ct = default)
    {
        var order = await _orders.GetDetailsAsync(orderId, ct) ?? throw new NotFoundException("Order", orderId);
        var payment = order.StripeTransaction;
        if (payment is null || string.IsNullOrEmpty(payment.PaymentIntentId))
            throw new ConflictException("This order has no payment confirmed by Stripe, so there is nothing to refund.");
        if (!OrderStatuses.Purchased.Contains(order.Status))
            throw new ConflictException($"An order that is {order.Status} cannot be refunded.");

        var alreadyRefunded = payment.RefundedAmount ?? 0m;
        var remaining = payment.Amount - alreadyRefunded;
        var amount = dto.Amount ?? remaining;
        if (remaining <= 0m)
            throw new ConflictException("This payment has already been refunded in full.");
        if (amount > remaining)
            throw new ConflictException($"At most {remaining:0.00} RSD can still be refunded.");

        var full = amount == remaining;
        if (dto.Restock && !(full && alreadyRefunded == 0m))
            throw new ValidationException(["Items can go back to stock only with a full refund of the whole order."]);

        // Same order, same amount, same refund state = same key: a double click returns the existing refund
        var key = $"refund-{payment.Id:N}-{IStripeService.ToMinorUnits(alreadyRefunded)}-{IStripeService.ToMinorUnits(amount)}";
        var refund = await _stripe.RefundAsync(payment.PaymentIntentId, amount, dto.Reason, key, ct);

        var recorded = false;
        await _unitOfWork.ExecuteInTransactionAsync(async token =>
        {
            recorded = await _payments.RecordRefundAsync(payment.Id, refund.Id, refund.Amount, _time.GetUtcNow().UtcDateTime, token);
            if (!recorded) return;

            // An UPDATE of its own: saving the loaded order would also write back the payment as it was read
            if (full)
                await _orders.SetStatusAsync(order.Id, OrderStatus.Refunded, token);
            if (dto.Restock)
                foreach (var item in order.Items)
                    await _products.AdjustStockAsync(item.ProductId, item.Quantity, token);
        }, ct);

        if (recorded)
        {
            _logger.LogInformation("Order {OrderId}: refunded {Amount} RSD (refund {RefundId}, full: {Full}, restock: {Restock})",
                order.Id, refund.Amount, refund.Id, full, dto.Restock);
            var user = await _users.FindByIdAsync(order.UserId.ToString());
            if (user?.Email is { } to)
                await _email.SendAsync(EmailTemplates.RefundIssued(order, refund.Amount, full, to, _urls.Order(order.Id)), ct);
        }

        return (await _orders.GetAdminDetailsAsync(orderId, ct))!.ToAdminDetailDto();
    }
}
