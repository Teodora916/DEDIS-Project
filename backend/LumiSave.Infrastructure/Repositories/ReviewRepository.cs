using LumiSave.Domain.Entities;
using LumiSave.Domain.Enums;
using LumiSave.Domain.Interfaces;
using LumiSave.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LumiSave.Infrastructure.Repositories;

public class ReviewRepository : GenericRepository<Review>, IReviewRepository
{
    public ReviewRepository(AppDbContext context) : base(context) { }

    public async Task<(IReadOnlyList<Review> Items, int Total)> GetPagedByProductAsync(
        Guid productId, int page, int pageSize, CancellationToken ct = default)
    {
        var query = _dbSet.AsNoTracking().Where(r => r.ProductId == productId);
        var total = await query.CountAsync(ct);
        var items = await query
            .Include(r => r.User)
            .OrderByDescending(r => r.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);
        return (items, total);
    }

    public async Task<Dictionary<int, int>> GetRatingCountsAsync(Guid productId, CancellationToken ct = default)
        => await _dbSet
            .Where(r => r.ProductId == productId)
            .GroupBy(r => r.Rating)
            .Select(g => new { Rating = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Rating, x => x.Count, ct);

    public async Task<Review?> GetByUserAndProductAsync(Guid userId, Guid productId, CancellationToken ct = default)
        => await _dbSet.IgnoreQueryFilters()
            .Include(r => r.User)
            .FirstOrDefaultAsync(r => r.UserId == userId && r.ProductId == productId, ct);

    public async Task<bool> HasPurchasedAsync(Guid userId, Guid productId, CancellationToken ct = default)
        => await _context.OrderItems.AnyAsync(
            i => i.ProductId == productId
                 && i.Order.UserId == userId
                 && OrderStatuses.Purchased.Contains(i.Order.Status),
            ct);

    public async Task RemoveAsync(Review review, CancellationToken ct = default)
    {
        _dbSet.Remove(review);
        await _context.SaveChangesAsync(ct);
    }
}
