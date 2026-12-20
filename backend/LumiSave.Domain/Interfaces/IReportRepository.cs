using LumiSave.Domain.Entities;
using LumiSave.Domain.Enums;

namespace LumiSave.Domain.Interfaces;

/// <summary>Read-only queries for the admin dashboard and sales reports.</summary>
public interface IReportRepository
{
    /// <summary>
    /// Orders that brought in money (paid or later, and refunded ones) created in [fromUtc, toUtc),
    /// each with its revenue: the total minus any refunded amount.
    /// </summary>
    Task<IReadOnlyList<RevenuePoint>> GetRevenuePointsAsync(DateTime fromUtc, DateTime toUtc, CancellationToken ct = default);

    /// <summary>
    /// Lines of orders that are still paid (not refunded) created in [fromUtc, toUtc), one per product and order,
    /// with the name and category the product has now (hidden products and categories included).
    /// </summary>
    Task<IReadOnlyList<SoldItem>> GetSoldItemsAsync(DateTime fromUtc, DateTime toUtc, CancellationToken ct = default);

    Task<Dictionary<OrderStatus, int>> CountOrdersByStatusAsync(CancellationToken ct = default);

    Task<int> CountCustomersAsync(CancellationToken ct = default);

    /// <summary>Active products at or below their low-stock threshold, lowest stock first.</summary>
    Task<IReadOnlyList<Product>> GetLowStockProductsAsync(int take, CancellationToken ct = default);

    /// <summary>The newest orders that are not abandoned checkouts, with their customer.</summary>
    Task<IReadOnlyList<Order>> GetRecentOrdersAsync(int take, CancellationToken ct = default);
}

/// <param name="Revenue">Order total minus what was refunded.</param>
public record RevenuePoint(Guid OrderId, DateTime CreatedAtUtc, decimal Revenue, decimal Refunded = 0m);

public record SoldItem(Guid ProductId, string ProductName, string Sku, string CategoryName, int Quantity, decimal Revenue);
