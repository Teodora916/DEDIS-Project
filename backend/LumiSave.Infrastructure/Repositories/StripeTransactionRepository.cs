using LumiSave.Domain.Entities;
using LumiSave.Domain.Interfaces;
using LumiSave.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LumiSave.Infrastructure.Repositories;

public class StripeTransactionRepository : GenericRepository<StripeTransaction>, IStripeTransactionRepository
{
    public StripeTransactionRepository(AppDbContext context) : base(context) { }

    public async Task<bool> ExistsByEventIdAsync(string stripeEventId, CancellationToken ct = default)
        => await _dbSet.AnyAsync(t => t.StripeEventId == stripeEventId, ct);
}
