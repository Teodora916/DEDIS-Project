using LumiSave.Domain.Entities;
using LumiSave.Domain.Interfaces;
using LumiSave.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LumiSave.Infrastructure.Repositories;

public class CategoryRepository : GenericRepository<Category>, ICategoryRepository
{
    public CategoryRepository(AppDbContext context) : base(context) { }

    // Global query filters hide inactive categories and products
    public async Task<IReadOnlyList<(Category Category, int ProductCount)>> GetActiveWithProductCountsAsync(
        CancellationToken ct = default)
    {
        var rows = await _dbSet.AsNoTracking()
            .OrderBy(c => c.SortOrder).ThenBy(c => c.Name)
            .Select(c => new { Category = c, Count = c.Products.Count() })
            .ToListAsync(ct);
        return rows.Select(r => (r.Category, r.Count)).ToList();
    }

    public async Task<Category?> GetBySlugAsync(string slug, CancellationToken ct = default)
        => await _dbSet.AsNoTracking().FirstOrDefaultAsync(c => c.Slug == slug, ct);

    public async Task<IReadOnlyList<(Category Category, int ProductCount, int ActiveProductCount)>> GetAllWithCountsAsync(
        CancellationToken ct = default)
    {
        var categories = await _dbSet.AsNoTracking().OrderBy(c => c.SortOrder).ThenBy(c => c.Name).ToListAsync(ct);
        var counts = await _context.Products.IgnoreQueryFilters()
            .GroupBy(p => p.CategoryId)
            .Select(g => new { CategoryId = g.Key, Total = g.Count(), Active = g.Count(p => p.IsActive) })
            .ToDictionaryAsync(x => x.CategoryId, ct);

        return categories
            .Select(c => counts.TryGetValue(c.Id, out var n) ? (c, n.Total, n.Active) : (c, 0, 0))
            .ToList();
    }

    public async Task<bool> SlugExistsAsync(string slug, Guid? exceptId = null, CancellationToken ct = default)
        => await _dbSet.IgnoreQueryFilters().AnyAsync(c => c.Slug == slug && c.Id != exceptId, ct);

    public async Task<bool> HasProductsAsync(Guid categoryId, CancellationToken ct = default)
        => await _context.Products.IgnoreQueryFilters().AnyAsync(p => p.CategoryId == categoryId, ct);
}
