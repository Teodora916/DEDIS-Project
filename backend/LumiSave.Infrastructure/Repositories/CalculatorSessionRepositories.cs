using LumiSave.Domain.Entities;
using LumiSave.Domain.Interfaces;
using LumiSave.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LumiSave.Infrastructure.Repositories;

public class LedCalculatorSessionRepository : GenericRepository<LedCalculatorSession>, ILedCalculatorSessionRepository
{
    public LedCalculatorSessionRepository(AppDbContext context) : base(context) { }

    public async Task<IReadOnlyList<LedCalculatorSession>> GetByUserIdAsync(Guid userId, CancellationToken ct = default)
        => await _dbSet.AsNoTracking()
            .Where(s => s.UserId == userId)
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync(ct);

    public async Task<LedCalculatorSession?> GetWithRecommendationsAsync(Guid id, CancellationToken ct = default)
        => await _dbSet.AsNoTracking()
            .Include(s => s.RecommendedProducts).ThenInclude(r => r.Product).ThenInclude(p => p.Category)
            .Include(s => s.RecommendedProducts).ThenInclude(r => r.Product).ThenInclude(p => p.Reviews)
            .AsSplitQuery()
            .FirstOrDefaultAsync(s => s.Id == id, ct);
}

public class SmartHomeCalculatorSessionRepository : GenericRepository<SmartHomeCalculatorSession>, ISmartHomeCalculatorSessionRepository
{
    public SmartHomeCalculatorSessionRepository(AppDbContext context) : base(context) { }

    public async Task<IReadOnlyList<SmartHomeCalculatorSession>> GetByUserIdAsync(Guid userId, CancellationToken ct = default)
        => await _dbSet.AsNoTracking()
            .Where(s => s.UserId == userId)
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync(ct);

    public async Task<SmartHomeCalculatorSession?> GetWithRecommendationsAsync(Guid id, CancellationToken ct = default)
        => await _dbSet.AsNoTracking()
            .Include(s => s.RecommendedProducts).ThenInclude(r => r.Product).ThenInclude(p => p.Category)
            .Include(s => s.RecommendedProducts).ThenInclude(r => r.Product).ThenInclude(p => p.Reviews)
            .AsSplitQuery()
            .FirstOrDefaultAsync(s => s.Id == id, ct);
}
