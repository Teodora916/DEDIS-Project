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

namespace LumiSave.Application.Services;

/// <summary>
/// Orders for the admin (FR-14): all customers' orders and the fulfilment steps. Payment states are not set here:
/// Paid comes only from the verified Stripe webhook and Refunded only from a refund (NFR-04).
/// </summary>
public interface IAdminOrderService
{
    Task<PagedResultDto<AdminOrderRowDto>> GetPagedAsync(AdminOrderQueryDto query, CancellationToken ct = default);
    Task<AdminOrderDetailDto> GetAsync(Guid id, CancellationToken ct = default);
    Task<AdminOrderDetailDto> UpdateStatusAsync(Guid id, string status, CancellationToken ct = default);
}

public class AdminOrderService : IAdminOrderService
{
    private readonly IOrderRepository _orders;
    private readonly IEmailService _email;
    private readonly UserManager<ApplicationUser> _users;
    private readonly CheckoutUrls _urls;

    public AdminOrderService(IOrderRepository orders, IEmailService email, UserManager<ApplicationUser> users, CheckoutUrls urls)
    {
        _orders = orders;
        _email = email;
        _users = users;
        _urls = urls;
    }

    public async Task<PagedResultDto<AdminOrderRowDto>> GetPagedAsync(AdminOrderQueryDto q, CancellationToken ct = default)
    {
        var query = new AdminOrderQuery(
            Page: q.Page,
            PageSize: q.PageSize,
            Status: string.IsNullOrWhiteSpace(q.Status) ? null : Enum.Parse<OrderStatus>(q.Status, ignoreCase: true),
            Search: q.Search,
            FromUtc: q.From is { } from ? ShopTime.StartOfDayUtc(from) : null,
            ToUtc: q.To is { } to ? ShopTime.StartOfDayUtc(to.AddDays(1)) : null);

        var (items, total) = await _orders.GetAdminPagedAsync(query, ct);
        return new PagedResultDto<AdminOrderRowDto>
        {
            Items = items.Select(o => o.ToAdminRowDto()).ToList(),
            TotalCount = total,
            Page = q.Page,
            PageSize = q.PageSize
        };
    }

    public async Task<AdminOrderDetailDto> GetAsync(Guid id, CancellationToken ct = default)
        => (await _orders.GetAdminDetailsAsync(id, ct) ?? throw new NotFoundException("Order", id)).ToAdminDetailDto();

    public async Task<AdminOrderDetailDto> UpdateStatusAsync(Guid id, string status, CancellationToken ct = default)
    {
        if (!Enum.TryParse<OrderStatus>(status, ignoreCase: true, out var target) || !Enum.IsDefined(target))
            throw new ValidationException([$"Unknown order status '{status}'."]);
        if (!OrderStatuses.Fulfilment.Contains(target))
            throw new ValidationException([target switch
            {
                OrderStatus.Paid => "An order becomes Paid only when Stripe's verified webhook confirms the payment.",
                OrderStatus.Refunded => "An order becomes Refunded only through a refund.",
                _ => $"The status {target} is set by the checkout, not by hand."
            }]);

        var order = await _orders.GetWithItemsAsync(id, ct) ?? throw new NotFoundException("Order", id);
        if (order.Status == target) return await GetAsync(id, ct);
        if (!OrderStatuses.NextByAdmin(order.Status).Contains(target))
            throw new ConflictException($"An order that is {order.Status} cannot become {target}.");

        order.Status = target;
        await _orders.UpdateAsync(order, ct);

        // The customer hears about every step (TB-8); a mail problem is logged by the email service and never thrown
        var user = await _users.FindByIdAsync(order.UserId.ToString());
        if (user?.Email is { } to)
            await _email.SendAsync(EmailTemplates.OrderStatusChanged(order, to, _urls.Order(order.Id)), ct);

        return await GetAsync(id, ct);
    }
}
