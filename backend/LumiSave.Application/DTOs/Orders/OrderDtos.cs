namespace LumiSave.Application.DTOs.Orders;

/// <summary>Delivery details entered at checkout; delivery is within Serbia only.</summary>
public class CheckoutDto
{
    public string ShippingFirstName { get; set; } = string.Empty;
    public string ShippingLastName { get; set; } = string.Empty;
    public string ShippingAddress { get; set; } = string.Empty;
    public string ShippingCity { get; set; } = string.Empty;
    public string ShippingPostalCode { get; set; } = string.Empty;
    public string ShippingPhone { get; set; } = string.Empty;
    public string? Notes { get; set; }
}

public class CheckoutSessionDto
{
    public Guid OrderId { get; set; }
    /// <summary>Stripe-hosted payment page to redirect the browser to.</summary>
    public string SessionUrl { get; set; } = string.Empty;
}

public class OrderSummaryDto
{
    public Guid Id { get; set; }
    /// <summary>Short reference shown to customers: the first 8 characters of the id.</summary>
    public string Number { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public decimal TotalAmount { get; set; }
    public int ItemCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class OrderDetailDto : OrderSummaryDto
{
    public decimal SubTotal { get; set; }
    public decimal ShippingCost { get; set; }
    /// <summary>VAT contained in the total (prices include VAT).</summary>
    public decimal VatIncluded { get; set; }
    public string ShippingFirstName { get; set; } = string.Empty;
    public string ShippingLastName { get; set; } = string.Empty;
    public string ShippingAddress { get; set; } = string.Empty;
    public string ShippingCity { get; set; } = string.Empty;
    public string ShippingPostalCode { get; set; } = string.Empty;
    public string ShippingCountry { get; set; } = string.Empty;
    public string ShippingPhone { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public List<OrderItemDto> Items { get; set; } = [];
    /// <summary>Set once the Stripe webhook has confirmed the payment.</summary>
    public OrderPaymentDto? Payment { get; set; }
}

public class OrderPaymentDto
{
    public DateTime PaidAt { get; set; }
    public decimal Amount { get; set; }
    public string? ReceiptUrl { get; set; }
    public decimal? RefundedAmount { get; set; }
    public DateTime? RefundedAt { get; set; }
}

public class OrderQueryDto
{
    public const int MaxPageSize = 50;

    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
}

public class OrderItemDto
{
    public Guid ProductId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Sku { get; set; } = string.Empty;
    /// <summary>Null when the product is no longer in the catalogue.</summary>
    public string? Slug { get; set; }
    public string? ImageUrl { get; set; }
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal TotalPrice { get; set; }
}
