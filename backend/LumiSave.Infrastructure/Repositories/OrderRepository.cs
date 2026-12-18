using LumiSave.Domain.Entities;
using LumiSave.Domain.Interfaces;
using LumiSave.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LumiSave.Infrastructure.Repositories;

public class OrderRepository : GenericRepository<Order>, IOrderRepository
{
    public OrderRepository(AppDbContext context) : base(context) { }

    // An order keeps showing its items after a product is deactivated, so the product filter is ignored here
    public async Task<Order?> GetDetailsAsync(Guid orderId, CancellationToken ct = default)
        => await _dbSet.IgnoreQueryFilters()
            .Include(o => o.Items).ThenInclude(i => i.Product)
            .AsSplitQuery()
            .FirstOrDefaultAsync(o => o.Id == orderId, ct);

    public async Task<Order?> GetWithItemsAsync(Guid orderId, CancellationToken ct = default)
        => await _dbSet.Include(o => o.Items).FirstOrDefaultAsync(o => o.Id == orderId, ct);
}
