using LumiSave.Domain.Entities;
using LumiSave.Domain.Enums;

namespace LumiSave.Domain.Interfaces;

/// <summary>Filters of the admin order list (FR-15). Dates are UTC bounds of CreatedAt, To exclusive.</summary>
public sealed record AdminOrderQuery(
    int Page = 1,
    int PageSize = 20,
    OrderStatus? Status = null,
    string? Search = null,
    DateTime? FromUtc = null,
    DateTime? ToUtc = null);

public interface IOrderRepository : IRepository<Order>
{
    /// <summary>
    /// One page of the user's orders with their items, newest first. Checkouts that were abandoned (cancelled
    /// without a payment) are left out.
    /// </summary>
    Task<(IReadOnlyList<Order> Items, int Total)> GetPagedByUserAsync(Guid userId, int page, int pageSize, CancellationToken ct = default);

    /// <summary>The order with its items and their products (also products that are no longer active) and its payment, tracked.</summary>
    Task<Order?> GetDetailsAsync(Guid orderId, CancellationToken ct = default);

    /// <summary>The order with its items only (no products), tracked, for changing its status.</summary>
    Task<Order?> GetWithItemsAsync(Guid orderId, CancellationToken ct = default);

    /// <summary>
    /// One page of all customers' orders with user and items, newest first. Abandoned checkouts (cancelled without a
    /// payment) are shown only when the Cancelled status is asked for.
    /// </summary>
    Task<(IReadOnlyList<Order> Items, int Total)> GetAdminPagedAsync(AdminOrderQuery query, CancellationToken ct = default);

    /// <summary>Like GetDetailsAsync, with the customer as well, not tracked.</summary>
    Task<Order?> GetAdminDetailsAsync(Guid orderId, CancellationToken ct = default);

    /// <summary>Sets the status in one UPDATE, without saving anything else that is loaded.</summary>
    Task SetStatusAsync(Guid orderId, OrderStatus status, CancellationToken ct = default);
}
