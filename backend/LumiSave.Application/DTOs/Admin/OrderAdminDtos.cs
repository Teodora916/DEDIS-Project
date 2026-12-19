using LumiSave.Application.DTOs.Orders;

namespace LumiSave.Application.DTOs.Admin;

/// <summary>Query string of GET /api/admin/orders.</summary>
public class AdminOrderQueryDto
{
    public const int MaxPageSize = 50;

    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    /// <summary>One OrderStatus; without it abandoned checkouts are left out.</summary>
    public string? Status { get; set; }
    /// <summary>Order number, customer e-mail or name.</summary>
    public string? Search { get; set; }
    /// <summary>First day, Belgrade time.</summary>
    public DateOnly? From { get; set; }
    /// <summary>Last day (inclusive), Belgrade time.</summary>
    public DateOnly? To { get; set; }
}

/// <summary>An order as the admin sees it: the customer's view plus who ordered, Stripe ids and the possible next steps.</summary>
public class AdminOrderDetailDto : OrderDetailDto
{
    public Guid CustomerId { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerEmail { get; set; } = string.Empty;
    public string? StripeSessionId { get; set; }
    public string? StripePaymentIntentId { get; set; }
    public DateTime UpdatedAt { get; set; }
    /// <summary>What can still be refunded, RSD (0 when the order has no refundable payment).</summary>
    public decimal RefundableAmount { get; set; }
    /// <summary>Items can go back to stock: only with the first refund and when it is a full one.</summary>
    public bool CanRestock { get; set; }
    /// <summary>Statuses the admin may set now (forward fulfilment steps only).</summary>
    public List<string> NextStatuses { get; set; } = [];
}

public class UpdateOrderStatusDto
{
    public string Status { get; set; } = string.Empty;
}
