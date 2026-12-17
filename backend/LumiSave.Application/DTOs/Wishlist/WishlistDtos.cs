using LumiSave.Application.DTOs.Products;

namespace LumiSave.Application.DTOs.Wishlist;

public class WishlistItemDto
{
    public Guid ProductId { get; set; }
    public DateTime AddedAt { get; set; }
    public ProductListDto Product { get; set; } = null!;
}

public class AddWishlistItemDto
{
    public Guid ProductId { get; set; }
}
