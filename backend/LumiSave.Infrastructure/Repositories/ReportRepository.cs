using LumiSave.Domain.Entities;
using LumiSave.Domain.Enums;
using LumiSave.Domain.Interfaces;
using LumiSave.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LumiSave.Infrastructure.Repositories;

public class ReportRepository : IReportRepository
{
    private static readonly OrderStatus[] Earning = [.. OrderStatuses.Purchased, OrderStatus.Refunded];

    private readonly AppDbContext _context;

    public ReportRepository(AppDbContext context) => _context = context;

    public async Task<IReadOnlyList<RevenuePoint>> GetRevenuePointsAsync(DateTime fromUtc, DateTime toUtc, CancellationToken ct = default)
    {
        var rows = await _context.Orders.AsNoTracking()
            .Where(o => Earning.Contains(o.Status) && o.CreatedAt >= fromUtc && o.CreatedAt < toUtc)
            .Select(o => new
            {
                o.Id,
                o.CreatedAt,
                o.TotalAmount,
                Refunded = o.StripeTransaction != null && o.StripeTransaction.RefundedAmount != null
                    ? o.StripeTransaction.RefundedAmount.Value
                    : 0m
            })
            .ToListAsync(ct);
        return rows.Select(o => new RevenuePoint(o.Id, o.CreatedAt, o.TotalAmount - o.Refunded, o.Refunded)).ToList();
    }

    public async Task<IReadOnlyList<SoldItem>> GetSoldItemsAsync(DateTime fromUtc, DateTime toUtc, CancellationToken ct = default)
        => await _context.OrderItems.AsNoTracking()
            .IgnoreQueryFilters()
            .Where(i => OrderStatuses.Purchased.Contains(i.Order.Status) && i.Order.CreatedAt >= fromUtc && i.Order.CreatedAt < toUtc)
            .Select(i => new SoldItem(i.ProductId, i.Product.Name, i.Product.SKU, i.Product.Category.Name, i.Quantity, i.TotalPrice))
            .ToListAsync(ct);

    public async Task<Dictionary<OrderStatus, int>> CountOrdersByStatusAsync(CancellationToken ct = default)
        => await _context.Orders
            .GroupBy(o => o.Status)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, ct);

    public async Task<int> CountCustomersAsync(CancellationToken ct = default)
        => await (from u in _context.Users
                  join ur in _context.UserRoles on u.Id equals ur.UserId
                  join r in _context.Roles on ur.RoleId equals r.Id
                  where r.Name == "CUSTOMER"
                  select u.Id).CountAsync(ct);

    public async Task<IReadOnlyList<Product>> GetLowStockProductsAsync(int take, CancellationToken ct = default)
        => await _context.Products.AsNoTracking()
            .Where(p => p.StockQuantity <= p.LowStockThreshold)
            .OrderBy(p => p.StockQuantity).ThenBy(p => p.Name)
            .Take(take)
            .ToListAsync(ct);

    public async Task<IReadOnlyList<Order>> GetRecentOrdersAsync(int take, CancellationToken ct = default)
        => await _context.Orders.AsNoTracking()
            .Where(o => !(o.Status == OrderStatus.Cancelled && o.StripeTransaction == null))
            .Include(o => o.User)
            .Include(o => o.Items)
            .OrderByDescending(o => o.CreatedAt)
            .Take(take)
            .AsSplitQuery()
            .ToListAsync(ct);
}
