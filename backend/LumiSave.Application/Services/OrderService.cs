using LumiSave.Application.Calculation;
using LumiSave.Application.DTOs.Common;
using LumiSave.Application.DTOs.Orders;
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
/// Orders. Checkout turns the server cart into a Pending order and opens a Stripe Checkout session for exactly
/// the order total. The order becomes Paid only from the verified Stripe webhook (NFR-04), never from here.
/// </summary>
public interface IOrderService
{
    Task<CheckoutSessionDto> CheckoutAsync(Guid userId, CheckoutDto dto, CancellationToken ct = default);

    /// <summary>The user's order history, newest first, without abandoned checkouts.</summary>
    Task<PagedResultDto<OrderSummaryDto>> GetMineAsync(Guid userId, OrderQueryDto query, CancellationToken ct = default);

    /// <summary>One of the user's own orders; someone else's order is reported as not found.</summary>
    Task<OrderDetailDto> GetAsync(Guid userId, Guid orderId, CancellationToken ct = default);
}

public class OrderService : IOrderService
{
    public const string ShippingCountry = "Serbia";

    private readonly IOrderRepository _orders;
    private readonly ICartRepository _cart;
    private readonly ISystemSettingService _settings;
    private readonly IStripeService _stripe;
    private readonly UserManager<ApplicationUser> _users;
    private readonly CheckoutUrls _urls;
    private readonly ILogger<OrderService> _logger;

    public OrderService(
        IOrderRepository orders,
        ICartRepository cart,
        ISystemSettingService settings,
        IStripeService stripe,
        UserManager<ApplicationUser> users,
        CheckoutUrls urls,
        ILogger<OrderService> logger)
    {
        _orders = orders;
        _cart = cart;
        _settings = settings;
        _stripe = stripe;
        _users = users;
        _urls = urls;
        _logger = logger;
    }

    public async Task<CheckoutSessionDto> CheckoutAsync(Guid userId, CheckoutDto dto, CancellationToken ct = default)
    {
        var user = await _users.FindByIdAsync(userId.ToString()) ?? throw new UnauthorizedException();

        var lines = await _cart.GetByUserAsync(userId, ct);
        if (lines.Count == 0)
            throw new ValidationException(["Your cart is empty."]);

        var shortLine = lines.FirstOrDefault(l => l.Quantity > l.Product.StockQuantity);
        if (shortLine is not null)
            throw new ConflictException(
                $"Only {shortLine.Product.StockQuantity} of '{shortLine.Product.Name}' left in stock. Update your cart and try again.");

        // Same calculation as the cart page, so the customer pays what the cart showed
        var pricing = await _settings.GetShopPricingAsync(ct);
        var amounts = OrderTotals.Calculate(lines.Sum(l => l.Product.Price * l.Quantity), pricing);

        var order = new Order
        {
            UserId = userId,
            Status = OrderStatus.Pending,
            SubTotal = amounts.SubTotal,
            ShippingCost = amounts.ShippingCost,
            TaxAmount = amounts.VatIncluded,
            TotalAmount = amounts.Total,
            ShippingFirstName = dto.ShippingFirstName.Trim(),
            ShippingLastName = dto.ShippingLastName.Trim(),
            ShippingAddress = dto.ShippingAddress.Trim(),
            ShippingCity = dto.ShippingCity.Trim(),
            ShippingPostalCode = dto.ShippingPostalCode.Trim(),
            ShippingCountry = ShippingCountry,
            ShippingPhone = dto.ShippingPhone.Trim(),
            Notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim(),
            Items = lines.Select(l => new OrderItem
            {
                ProductId = l.ProductId,
                ProductNameSnapshot = l.Product.Name,
                ProductSkuSnapshot = l.Product.SKU,
                Quantity = l.Quantity,
                UnitPrice = l.Product.Price,
                TotalPrice = l.Product.Price * l.Quantity
            }).ToList()
        };
        await _orders.AddAsync(order, ct);

        StripeCheckoutSession session;
        try
        {
            session = await _stripe.CreateCheckoutSessionAsync(new StripeCheckoutRequest(
                order.Id,
                user.Email!,
                lines.Select(l => new StripeLineItem(
                    l.Product.Name, ProductMappings.FirstImageUrl(l.Product.ImageUrls), l.Product.Price, l.Quantity)).ToList(),
                order.ShippingCost,
                _urls.Success(order.Id),
                _urls.Cancel), ct);
        }
        catch (Exception ex)
        {
            // No payment page was opened, so the order can never be paid
            _logger.LogError(ex, "Stripe Checkout session for order {OrderId} could not be created", order.Id);
            order.Status = OrderStatus.Cancelled;
            await _orders.UpdateAsync(order, CancellationToken.None);
            throw;
        }

        // The cart stays as it is until the payment is confirmed, so a cancelled payment loses nothing
        order.StripeSessionId = session.Id;
        await _orders.UpdateAsync(order, ct);

        return new CheckoutSessionDto { OrderId = order.Id, SessionUrl = session.Url };
    }

    public async Task<PagedResultDto<OrderSummaryDto>> GetMineAsync(Guid userId, OrderQueryDto query, CancellationToken ct = default)
    {
        var (items, total) = await _orders.GetPagedByUserAsync(userId, query.Page, query.PageSize, ct);
        return new PagedResultDto<OrderSummaryDto>
        {
            Items = items.Select(o => o.ToSummaryDto()).ToList(),
            TotalCount = total,
            Page = query.Page,
            PageSize = query.PageSize
        };
    }

    public async Task<OrderDetailDto> GetAsync(Guid userId, Guid orderId, CancellationToken ct = default)
    {
        var order = await _orders.GetDetailsAsync(orderId, ct);
        if (order is null || order.UserId != userId)
            throw new NotFoundException("Order", orderId);
        return order.ToDetailDto();
    }
}
