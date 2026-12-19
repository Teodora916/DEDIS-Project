namespace LumiSave.Domain.Enums;

public static class OrderStatuses
{
    /// <summary>Statuses of an order whose payment went through (it may be shipped or completed since).</summary>
    public static readonly OrderStatus[] Purchased =
        [OrderStatus.Paid, OrderStatus.Processing, OrderStatus.Shipped, OrderStatus.Delivered, OrderStatus.Completed];

    /// <summary>
    /// Statuses the admin can move a paid order to, in workflow order. Paid comes only from the verified Stripe
    /// webhook and Refunded only from a refund (NFR-04); Pending and Cancelled belong to the checkout.
    /// </summary>
    public static readonly OrderStatus[] Fulfilment =
        [OrderStatus.Processing, OrderStatus.Shipped, OrderStatus.Delivered, OrderStatus.Completed];

    /// <summary>The statuses an order can move to by hand: only forward along the fulfilment steps.</summary>
    public static IReadOnlyList<OrderStatus> NextByAdmin(OrderStatus current)
    {
        var position = Array.IndexOf(Purchased, current);
        return position < 0 ? [] : Purchased[(position + 1)..];
    }
}
