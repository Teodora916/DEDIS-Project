using LumiSave.Domain.Entities;
using LumiSave.Domain.Enums;
using LumiSave.Domain.Interfaces;
using LumiSave.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LumiSave.Infrastructure.Repositories;

public class OrderRepository : GenericRepository<Order>, IOrderRepository
{
    public OrderRepository(AppDbContext context) : base(context) { }

    public async Task<(IReadOnlyList<Order> Items, int Total)> GetPagedByUserAsync(
        Guid userId, int page, int pageSize, CancellationToken ct = default)
    {
        var query = _dbSet.AsNoTracking()
            .Where(o => o.UserId == userId)
            .Where(o => !(o.Status == OrderStatus.Cancelled && o.StripeTransaction == null));
        var total = await query.CountAsync(ct);
        var items = await query
            .Include(o => o.Items)
            .OrderByDescending(o => o.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .AsSplitQuery()
            .ToListAsync(ct);
        return (items, total);
    }

    // An order keeps showing its items after a product is deactivated, so the product filter is ignored here
    public async Task<Order?> GetDetailsAsync(Guid orderId, CancellationToken ct = default)
        => await _dbSet.IgnoreQueryFilters()
            .Include(o => o.Items).ThenInclude(i => i.Product)
            .Include(o => o.StripeTransaction)
            .AsSplitQuery()
            .FirstOrDefaultAsync(o => o.Id == orderId, ct);

    public async Task<Order?> GetWithItemsAsync(Guid orderId, CancellationToken ct = default)
        => await _dbSet.Include(o => o.Items).FirstOrDefaultAsync(o => o.Id == orderId, ct);

    public async Task<(IReadOnlyList<Order> Items, int Total)> GetAdminPagedAsync(AdminOrderQuery q, CancellationToken ct = default)
    {
        var query = _dbSet.AsNoTracking();
        query = q.Status.HasValue
            ? query.Where(o => o.Status == q.Status.Value)
            : query.Where(o => !(o.Status == OrderStatus.Cancelled && o.StripeTransaction == null));
        if (q.FromUtc.HasValue) query = query.Where(o => o.CreatedAt >= q.FromUtc.Value);
        if (q.ToUtc.HasValue) query = query.Where(o => o.CreatedAt < q.ToUtc.Value);

        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            var term = q.Search.Trim();
            var pattern = $"%{term.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%";
            // The order number is the first 8 hex digits of the id
            var number = term.TrimStart('#').ToLowerInvariant();
            var byNumber = number.Length is >= 4 and <= 8 && number.All(Uri.IsHexDigit);
            query = query.Where(o =>
                (byNumber && o.Id.ToString().StartsWith(number)) ||
                EF.Functions.ILike(o.User.Email!, pattern, "\\") ||
                EF.Functions.ILike(o.ShippingFirstName + " " + o.ShippingLastName, pattern, "\\") ||
                EF.Functions.ILike(o.User.FirstName + " " + o.User.LastName, pattern, "\\"));
        }

        var total = await query.CountAsync(ct);
        var items = await query
            .Include(o => o.User)
            .Include(o => o.Items)
            .OrderByDescending(o => o.CreatedAt)
            .Skip((q.Page - 1) * q.PageSize)
            .Take(q.PageSize)
            .AsSplitQuery()
            .ToListAsync(ct);
        return (items, total);
    }

    public async Task<Order?> GetAdminDetailsAsync(Guid orderId, CancellationToken ct = default)
        => await _dbSet.IgnoreQueryFilters().AsNoTracking()
            .Include(o => o.User)
            .Include(o => o.Items).ThenInclude(i => i.Product)
            .Include(o => o.StripeTransaction)
            .AsSplitQuery()
            .FirstOrDefaultAsync(o => o.Id == orderId, ct);

    public async Task SetStatusAsync(Guid orderId, OrderStatus status, CancellationToken ct = default)
        => await _dbSet.Where(o => o.Id == orderId).ExecuteUpdateAsync(s => s
            .SetProperty(o => o.Status, status)
            .SetProperty(o => o.UpdatedAt, DateTime.UtcNow), ct);
}
