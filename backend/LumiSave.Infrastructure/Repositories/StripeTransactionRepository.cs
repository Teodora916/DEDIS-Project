using LumiSave.Domain.Entities;
using LumiSave.Domain.Enums;
using LumiSave.Domain.Interfaces;
using LumiSave.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LumiSave.Infrastructure.Repositories;

public class StripeTransactionRepository : GenericRepository<StripeTransaction>, IStripeTransactionRepository
{
    public StripeTransactionRepository(AppDbContext context) : base(context) { }

    public async Task<bool> ExistsByEventIdAsync(string stripeEventId, CancellationToken ct = default)
        => await _dbSet.AnyAsync(t => t.StripeEventId == stripeEventId, ct);

    public async Task<PaymentPage> GetAdminPagedAsync(PaymentQuery q, CancellationToken ct = default)
    {
        var query = _dbSet.AsNoTracking();
        query = q.State switch
        {
            PaymentState.Paid => query.Where(t => (t.RefundedAmount ?? 0m) == 0m),
            PaymentState.PartiallyRefunded => query.Where(t => (t.RefundedAmount ?? 0m) > 0m && t.RefundedAmount < t.Amount),
            PaymentState.Refunded => query.Where(t => t.RefundedAmount >= t.Amount),
            _ => query
        };
        if (q.FromUtc.HasValue) query = query.Where(t => t.CreatedAt >= q.FromUtc.Value);
        if (q.ToUtc.HasValue) query = query.Where(t => t.CreatedAt < q.ToUtc.Value);
        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            var term = q.Search.Trim();
            var pattern = $"%{term.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%";
            var number = term.TrimStart('#').ToLowerInvariant();
            var byNumber = number.Length is >= 4 and <= 8 && number.All(Uri.IsHexDigit);
            query = query.Where(t =>
                (byNumber && t.OrderId.ToString().StartsWith(number)) ||
                EF.Functions.ILike(t.Order.User.Email!, pattern, "\\") ||
                EF.Functions.ILike(t.PaymentIntentId, pattern, "\\"));
        }

        var totals = await query
            .GroupBy(_ => 1)
            .Select(g => new { Count = g.Count(), Gross = g.Sum(t => t.Amount), Refunded = g.Sum(t => t.RefundedAmount ?? 0m) })
            .FirstOrDefaultAsync(ct);

        var items = await query
            .Include(t => t.Order).ThenInclude(o => o.User)
            .OrderByDescending(t => t.CreatedAt)
            .Skip((q.Page - 1) * q.PageSize)
            .Take(q.PageSize)
            .ToListAsync(ct);

        return new PaymentPage(items, totals?.Count ?? 0, totals?.Gross ?? 0m, totals?.Refunded ?? 0m);
    }

    public async Task<bool> RecordRefundAsync(
        Guid transactionId, string refundId, decimal amount, DateTime refundedAtUtc, CancellationToken ct = default)
    {
        var updated = await _dbSet
            .Where(t => t.Id == transactionId
                        && (t.RefundId == null || t.RefundId != refundId)
                        && (t.RefundedAmount ?? 0m) + amount <= t.Amount)
            .ExecuteUpdateAsync(s => s
                .SetProperty(t => t.RefundedAmount, t => (t.RefundedAmount ?? 0m) + amount)
                .SetProperty(t => t.RefundId, refundId)
                .SetProperty(t => t.RefundedAt, refundedAtUtc)
                .SetProperty(t => t.Status, t => (t.RefundedAmount ?? 0m) + amount >= t.Amount ? "refunded" : "partially_refunded")
                .SetProperty(t => t.UpdatedAt, refundedAtUtc), ct);
        return updated == 1;
    }
}
