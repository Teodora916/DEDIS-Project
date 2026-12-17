using LumiSave.Domain.Entities;
using LumiSave.Domain.Interfaces;
using LumiSave.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LumiSave.Infrastructure.Repositories;

public class CartRepository : GenericRepository<CartItem>, ICartRepository
{
    public CartRepository(AppDbContext context) : base(context) { }

    // Lines of inactive products drop out: the Product query filter applies to the include
    public async Task<IReadOnlyList<CartItem>> GetByUserAsync(Guid userId, CancellationToken ct = default)
        => await _dbSet.AsNoTracking()
            .Include(c => c.Product)
            .Where(c => c.UserId == userId)
            .OrderBy(c => c.CreatedAt)
            .ToListAsync(ct);

    public async Task<CartItem?> GetItemAsync(Guid userId, Guid productId, CancellationToken ct = default)
        => await _dbSet.FirstOrDefaultAsync(c => c.UserId == userId && c.ProductId == productId, ct);

    public async Task RemoveAsync(CartItem item, CancellationToken ct = default)
    {
        _dbSet.Remove(item);
        await _context.SaveChangesAsync(ct);
    }

    public async Task ClearAsync(Guid userId, CancellationToken ct = default)
        => await _dbSet.Where(c => c.UserId == userId).ExecuteDeleteAsync(ct);
}
