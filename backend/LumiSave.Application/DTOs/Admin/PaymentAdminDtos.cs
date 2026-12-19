using LumiSave.Application.DTOs.Common;

namespace LumiSave.Application.DTOs.Admin;

/// <summary>Query string of GET /api/admin/payments.</summary>
public class AdminPaymentQueryDto
{
    public const int MaxPageSize = 50;

    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    /// <summary>Paid, PartiallyRefunded or Refunded.</summary>
    public string? State { get; set; }
    /// <summary>Order number, customer e-mail or payment intent id.</summary>
    public string? Search { get; set; }
    public DateOnly? From { get; set; }
    public DateOnly? To { get; set; }
}

public class AdminPaymentRowDto
{
    public Guid Id { get; set; }
    public Guid OrderId { get; set; }
    public string OrderNumber { get; set; } = string.Empty;
    public string OrderStatus { get; set; } = string.Empty;
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerEmail { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public decimal RefundedAmount { get; set; }
    public decimal NetAmount { get; set; }
    public string State { get; set; } = string.Empty;
    public DateTime PaidAt { get; set; }
    public DateTime? RefundedAt { get; set; }
    public string PaymentIntentId { get; set; } = string.Empty;
    public string? ReceiptUrl { get; set; }
}

/// <summary>A page of payments with totals over every payment that matches the filters.</summary>
public class AdminPaymentsDto
{
    public PagedResultDto<AdminPaymentRowDto> Payments { get; set; } = new();
    public int Count { get; set; }
    public decimal GrossAmount { get; set; }
    public decimal RefundedAmount { get; set; }
    public decimal NetAmount { get; set; }
}

/// <summary>Body of POST /api/admin/orders/{id}/refund.</summary>
public class RefundOrderDto
{
    /// <summary>RSD; without it, everything not yet refunded.</summary>
    public decimal? Amount { get; set; }
    /// <summary>requested_by_customer (default), duplicate or fraudulent.</summary>
    public string Reason { get; set; } = "requested_by_customer";
    /// <summary>Put the items back in stock; only with a full refund.</summary>
    public bool Restock { get; set; }
}
