using LumiSave.Domain.Entities;

namespace LumiSave.Domain.Interfaces;

public interface IOrderRepository : IRepository<Order>
{
    /// <summary>The order with its items and their products (also products that are no longer active), tracked.</summary>
    Task<Order?> GetDetailsAsync(Guid orderId, CancellationToken ct = default);

    /// <summary>The order with its items only (no products), tracked, for changing its status.</summary>
    Task<Order?> GetWithItemsAsync(Guid orderId, CancellationToken ct = default);
}
