using LumiSave.Domain.Entities;

namespace LumiSave.Domain.Interfaces;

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
}
