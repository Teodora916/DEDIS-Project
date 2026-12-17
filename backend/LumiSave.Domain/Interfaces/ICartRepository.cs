using LumiSave.Domain.Entities;

namespace LumiSave.Domain.Interfaces;

public interface ICartRepository : IRepository<CartItem>
{
    /// <summary>The user's cart items with their (active) products, oldest first.</summary>
    Task<IReadOnlyList<CartItem>> GetByUserAsync(Guid userId, CancellationToken ct = default);

    /// <summary>The cart line of one product, tracked for update, or null.</summary>
    Task<CartItem?> GetItemAsync(Guid userId, Guid productId, CancellationToken ct = default);

    Task RemoveAsync(CartItem item, CancellationToken ct = default);

    Task ClearAsync(Guid userId, CancellationToken ct = default);
}
