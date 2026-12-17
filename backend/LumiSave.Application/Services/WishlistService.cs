using LumiSave.Application.DTOs.Wishlist;
using LumiSave.Application.Mappings;
using LumiSave.Domain.Entities;
using LumiSave.Domain.Exceptions;
using LumiSave.Domain.Interfaces;

namespace LumiSave.Application.Services;

/// <summary>
/// Products a logged-in user saved for later. Adding twice and removing a product that is not on the list
/// are both no-ops, so the heart button can be clicked without checking first. Every call returns the whole list.
/// </summary>
public interface IWishlistService
{
    Task<IReadOnlyList<WishlistItemDto>> GetAsync(Guid userId, CancellationToken ct = default);
    Task<IReadOnlyList<WishlistItemDto>> AddAsync(Guid userId, AddWishlistItemDto dto, CancellationToken ct = default);
    Task<IReadOnlyList<WishlistItemDto>> RemoveAsync(Guid userId, Guid productId, CancellationToken ct = default);
}

public class WishlistService : IWishlistService
{
    private readonly IWishlistRepository _wishlist;
    private readonly IProductRepository _products;

    public WishlistService(IWishlistRepository wishlist, IProductRepository products)
    {
        _wishlist = wishlist;
        _products = products;
    }

    public async Task<IReadOnlyList<WishlistItemDto>> GetAsync(Guid userId, CancellationToken ct = default)
        => (await _wishlist.GetByUserAsync(userId, ct)).Select(w => w.ToDto()).ToList();

    public async Task<IReadOnlyList<WishlistItemDto>> AddAsync(Guid userId, AddWishlistItemDto dto, CancellationToken ct = default)
    {
        // Only active products can be saved (the query filter hides the rest)
        if ((await _products.GetActiveByIdsAsync([dto.ProductId], ct)).Count == 0)
            throw new NotFoundException("Product", dto.ProductId);

        if (await _wishlist.GetItemAsync(userId, dto.ProductId, ct) is null)
            await _wishlist.AddAsync(new WishlistItem { UserId = userId, ProductId = dto.ProductId }, ct);

        return await GetAsync(userId, ct);
    }

    public async Task<IReadOnlyList<WishlistItemDto>> RemoveAsync(Guid userId, Guid productId, CancellationToken ct = default)
    {
        var item = await _wishlist.GetItemAsync(userId, productId, ct);
        if (item is not null)
            await _wishlist.RemoveAsync(item, ct);

        return await GetAsync(userId, ct);
    }
}
