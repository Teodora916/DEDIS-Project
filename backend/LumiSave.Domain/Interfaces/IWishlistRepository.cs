using LumiSave.Domain.Entities;

namespace LumiSave.Domain.Interfaces;

public interface IWishlistRepository : IRepository<WishlistItem>
{
    /// <summary>The user's saved products (active ones only), newest first.</summary>
    Task<IReadOnlyList<WishlistItem>> GetByUserAsync(Guid userId, CancellationToken ct = default);

    Task<WishlistItem?> GetItemAsync(Guid userId, Guid productId, CancellationToken ct = default);

    Task RemoveAsync(WishlistItem item, CancellationToken ct = default);
}
