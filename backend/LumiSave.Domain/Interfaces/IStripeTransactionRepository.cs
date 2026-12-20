using LumiSave.Domain.Entities;
using LumiSave.Domain.Enums;

namespace LumiSave.Domain.Interfaces;

/// <summary>Filters of the admin payments list (FR-16). Dates are UTC bounds of the payment time, To exclusive.</summary>
public sealed record PaymentQuery(
    int Page = 1,
    int PageSize = 20,
    PaymentState? State = null,
    string? Search = null,
    DateTime? FromUtc = null,
    DateTime? ToUtc = null);

/// <summary>One page of payments plus totals over all payments that match the filters.</summary>
public sealed record PaymentPage(IReadOnlyList<StripeTransaction> Items, int Total, decimal Gross, decimal Refunded);

public interface IStripeTransactionRepository : IRepository<StripeTransaction>
{
    /// <summary>True when a payment was already recorded for this Stripe event (StripeEventId is unique).</summary>
    Task<bool> ExistsByEventIdAsync(string stripeEventId, CancellationToken ct = default);

    /// <summary>Payments with their order and customer, newest first.</summary>
    Task<PaymentPage> GetAdminPagedAsync(PaymentQuery query, CancellationToken ct = default);

    /// <summary>
    /// Adds a refund to the payment in one UPDATE. Returns false (and changes nothing) when this refund is already
    /// recorded or would refund more than was paid, so a repeated request cannot count a refund twice.
    /// </summary>
    Task<bool> RecordRefundAsync(Guid transactionId, string refundId, decimal amount, DateTime refundedAtUtc, CancellationToken ct = default);
}
