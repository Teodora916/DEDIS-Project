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
}
