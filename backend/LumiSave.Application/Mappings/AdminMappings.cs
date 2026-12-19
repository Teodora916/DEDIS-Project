using LumiSave.Application.DTOs.Admin;
using LumiSave.Domain.Entities;
using LumiSave.Domain.Enums;

namespace LumiSave.Application.Mappings;

public static class AdminMappings
{
    /// <summary>Expects User and Items to be loaded.</summary>
    public static AdminOrderRowDto ToAdminRowDto(this Order o) => new()
    {
        Id = o.Id,
        Number = OrderMappings.Number(o.Id),
        CustomerName = $"{o.User.FirstName} {o.User.LastName}".Trim(),
        CustomerEmail = o.User.Email ?? string.Empty,
        Status = o.Status.ToString(),
        ItemCount = o.Items.Sum(i => i.Quantity),
        TotalAmount = o.TotalAmount,
        CreatedAt = o.CreatedAt
    };

    public static LowStockProductDto ToLowStockDto(this Product p) => new()
    {
        Id = p.Id,
        Name = p.Name,
        Sku = p.SKU,
        StockQuantity = p.StockQuantity,
        LowStockThreshold = p.LowStockThreshold
    };

    /// <summary>Expects User, Items (with Product) and StripeTransaction to be loaded.</summary>
    public static AdminOrderDetailDto ToAdminDetailDto(this Order o)
    {
        var dto = OrderMappings.FillDetail(o, new AdminOrderDetailDto());
        dto.CustomerId = o.UserId;
        dto.CustomerName = $"{o.User.FirstName} {o.User.LastName}".Trim();
        dto.CustomerEmail = o.User.Email ?? string.Empty;
        dto.StripeSessionId = o.StripeSessionId;
        dto.StripePaymentIntentId = o.StripePaymentIntentId;
        dto.UpdatedAt = o.UpdatedAt ?? o.CreatedAt;
        dto.NextStatuses = OrderStatuses.NextByAdmin(o.Status).Select(s => s.ToString()).ToList();
        if (o.StripeTransaction is { } t && OrderStatuses.Purchased.Contains(o.Status))
        {
            dto.RefundableAmount = t.Amount - (t.RefundedAmount ?? 0m);
            dto.CanRestock = (t.RefundedAmount ?? 0m) == 0m;
        }
        return dto;
    }

    /// <summary>Expects Order with User to be loaded.</summary>
    public static AdminPaymentRowDto ToAdminRowDto(this StripeTransaction t)
    {
        var refunded = t.RefundedAmount ?? 0m;
        return new AdminPaymentRowDto
        {
            Id = t.Id,
            OrderId = t.OrderId,
            OrderNumber = OrderMappings.Number(t.OrderId),
            OrderStatus = t.Order.Status.ToString(),
            CustomerName = $"{t.Order.User.FirstName} {t.Order.User.LastName}".Trim(),
            CustomerEmail = t.Order.User.Email ?? t.CustomerEmail ?? string.Empty,
            Amount = t.Amount,
            RefundedAmount = refunded,
            NetAmount = t.Amount - refunded,
            State = (refunded == 0m ? PaymentState.Paid : refunded >= t.Amount ? PaymentState.Refunded : PaymentState.PartiallyRefunded).ToString(),
            PaidAt = t.CreatedAt,
            RefundedAt = t.RefundedAt,
            PaymentIntentId = t.PaymentIntentId,
            ReceiptUrl = t.ReceiptUrl
        };
    }
}
