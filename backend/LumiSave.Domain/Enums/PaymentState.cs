namespace LumiSave.Domain.Enums;

/// <summary>Where a confirmed Stripe payment stands after refunds.</summary>
public enum PaymentState
{
    Paid,
    PartiallyRefunded,
    Refunded
}
