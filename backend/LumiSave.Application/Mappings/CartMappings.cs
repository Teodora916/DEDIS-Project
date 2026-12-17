using LumiSave.Application.DTOs.Cart;
using LumiSave.Domain.Entities;

namespace LumiSave.Application.Mappings;

public static class CartMappings
{
    /// <summary>Expects Product to be loaded.</summary>
    public static CartItemDto ToDto(this CartItem item) => item.Product.ToCartLine(item.Quantity);

    /// <summary>A cart line priced from the catalogue.</summary>
    public static CartItemDto ToCartLine(this Product product, int quantity) => new()
    {
        ProductId = product.Id,
        Name = product.Name,
        Slug = product.Slug,
        Sku = product.SKU,
        ImageUrl = ProductMappings.FirstImageUrl(product.ImageUrls),
        Price = product.Price,
        Quantity = quantity,
        LineTotal = product.Price * quantity,
        StockQuantity = product.StockQuantity,
        IsAvailable = product.StockQuantity >= quantity
    };
}
