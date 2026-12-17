using LumiSave.Domain.Entities;
using LumiSave.Domain.Interfaces;
using LumiSave.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LumiSave.Infrastructure.Repositories;

public class WishlistRepository : GenericRepository<WishlistItem>, IWishlistRepository
{
    public WishlistRepository(AppDbContext context) : base(context) { }

    // Items of inactive products drop out: the Product query filter applies to the include
    public async Task<IReadOnlyList<WishlistItem>> GetByUserAsync(Guid userId, CancellationToken ct = default)
        => await _dbSet.AsNoTracking()
            .Include(w => w.Product).ThenInclude(p => p.Category)
            .Include(w => w.Product).ThenInclude(p => p.Reviews)
            .Where(w => w.UserId == userId)
            .OrderByDescending(w => w.CreatedAt)
            .ToListAsync(ct);

    public async Task<WishlistItem?> GetItemAsync(Guid userId, Guid productId, CancellationToken ct = default)
        => await _dbSet.FirstOrDefaultAsync(w => w.UserId == userId && w.ProductId == productId, ct);

    public async Task RemoveAsync(WishlistItem item, CancellationToken ct = default)
    {
        _dbSet.Remove(item);
        await _context.SaveChangesAsync(ct);
    }
}
