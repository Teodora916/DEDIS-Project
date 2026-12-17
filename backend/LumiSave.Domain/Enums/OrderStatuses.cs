namespace LumiSave.Domain.Enums;

public static class OrderStatuses
{
    /// <summary>Statuses of an order whose payment went through (it may be shipped or completed since).</summary>
    public static readonly OrderStatus[] Purchased =
        [OrderStatus.Paid, OrderStatus.Processing, OrderStatus.Shipped, OrderStatus.Delivered, OrderStatus.Completed];
}
