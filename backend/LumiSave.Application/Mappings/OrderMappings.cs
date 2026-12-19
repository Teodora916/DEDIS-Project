using LumiSave.Application.DTOs.Orders;
using LumiSave.Domain.Entities;

namespace LumiSave.Application.Mappings;

public static class OrderMappings
{
    public static string Number(Guid id) => id.ToString("N")[..8].ToUpperInvariant();

    /// <summary>Expects Items (with Product) to be loaded.</summary>
    public static OrderDetailDto ToDetailDto(this Order o) => FillDetail(o, new OrderDetailDto());

    /// <summary>Fills the customer's view of the order; used for the admin's view as well.</summary>
    public static T FillDetail<T>(Order o, T dto) where T : OrderDetailDto
    {
        FillSummary(o, dto);
        dto.SubTotal = o.SubTotal;
        dto.ShippingCost = o.ShippingCost;
        dto.VatIncluded = o.TaxAmount;
        dto.ShippingFirstName = o.ShippingFirstName;
        dto.ShippingLastName = o.ShippingLastName;
        dto.ShippingAddress = o.ShippingAddress;
        dto.ShippingCity = o.ShippingCity;
        dto.ShippingPostalCode = o.ShippingPostalCode;
        dto.ShippingCountry = o.ShippingCountry;
        dto.ShippingPhone = o.ShippingPhone;
        dto.Notes = o.Notes;
        dto.Items = o.Items.Select(i => new OrderItemDto
        {
            ProductId = i.ProductId,
            Name = i.ProductNameSnapshot,
            Sku = i.ProductSkuSnapshot,
            Slug = i.Product is { IsActive: true } p ? p.Slug : null,
            ImageUrl = i.Product is null ? null : ProductMappings.FirstImageUrl(i.Product.ImageUrls),
            Quantity = i.Quantity,
            UnitPrice = i.UnitPrice,
            TotalPrice = i.TotalPrice
        }).ToList();
        dto.Payment = o.StripeTransaction is { } t
            ? new OrderPaymentDto
            {
                PaidAt = t.CreatedAt,
                Amount = t.Amount,
                ReceiptUrl = t.ReceiptUrl,
                RefundedAmount = t.RefundedAmount,
                RefundedAt = t.RefundedAt
            }
            : null;
        return dto;
    }

    /// <summary>Expects Items to be loaded (for the item count).</summary>
    public static OrderSummaryDto ToSummaryDto(this Order o) => FillSummary(o, new OrderSummaryDto());

    private static T FillSummary<T>(Order o, T dto) where T : OrderSummaryDto
    {
        dto.Id = o.Id;
        dto.Number = Number(o.Id);
        dto.Status = o.Status.ToString();
        dto.TotalAmount = o.TotalAmount;
        dto.ItemCount = o.Items.Sum(i => i.Quantity);
        dto.CreatedAt = o.CreatedAt;
        return dto;
    }
}
