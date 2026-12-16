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
}
