using LumiSave.Application.DTOs.Wishlist;
using LumiSave.Domain.Entities;

namespace LumiSave.Application.Mappings;

public static class WishlistMappings
{
    /// <summary>Expects Product (with Category and Reviews) to be loaded.</summary>
    public static WishlistItemDto ToDto(this WishlistItem item) => new()
    {
        ProductId = item.ProductId,
        AddedAt = item.CreatedAt,
        Product = item.Product.ToListDto()
    };
}
