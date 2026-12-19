using LumiSave.Application.DTOs.Admin;
using LumiSave.Domain.Entities;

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
}
