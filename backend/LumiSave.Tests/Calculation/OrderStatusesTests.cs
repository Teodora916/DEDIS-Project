using LumiSave.Domain.Enums;

namespace LumiSave.Tests.Calculation;

/// <summary>The admin moves a paid order forward; Paid and Refunded are never set by hand (NFR-04).</summary>
public class OrderStatusesTests
{
    [Fact]
    public void Paid_order_can_move_to_any_later_step()
        => Assert.Equal(
            [OrderStatus.Processing, OrderStatus.Shipped, OrderStatus.Delivered, OrderStatus.Completed],
            OrderStatuses.NextByAdmin(OrderStatus.Paid));

    [Fact]
    public void Shipped_order_cannot_go_back()
        => Assert.Equal([OrderStatus.Delivered, OrderStatus.Completed], OrderStatuses.NextByAdmin(OrderStatus.Shipped));

    [Theory]
    [InlineData(OrderStatus.Pending)]
    [InlineData(OrderStatus.Cancelled)]
    [InlineData(OrderStatus.Refunded)]
    [InlineData(OrderStatus.Completed)]
    public void Unpaid_finished_or_refunded_orders_cannot_be_moved(OrderStatus status)
        => Assert.Empty(OrderStatuses.NextByAdmin(status));

    [Fact]
    public void Paid_and_Refunded_are_never_a_manual_target()
    {
        Assert.DoesNotContain(OrderStatus.Paid, OrderStatuses.Fulfilment);
        Assert.DoesNotContain(OrderStatus.Refunded, OrderStatuses.Fulfilment);
    }
}
