using LumiSave.Domain.Entities;

namespace LumiSave.Domain.Interfaces;

public interface IStripeTransactionRepository : IRepository<StripeTransaction>
{
    /// <summary>True when a payment was already recorded for this Stripe event (StripeEventId is unique).</summary>
    Task<bool> ExistsByEventIdAsync(string stripeEventId, CancellationToken ct = default);
}
