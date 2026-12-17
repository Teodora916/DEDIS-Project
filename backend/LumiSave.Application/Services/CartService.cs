using LumiSave.Application.Calculation;
using LumiSave.Application.DTOs.Cart;
using LumiSave.Application.Mappings;
using LumiSave.Application.Validators;
using LumiSave.Domain.Entities;
using LumiSave.Domain.Exceptions;
using LumiSave.Domain.Interfaces;

namespace LumiSave.Application.Services;

/// <summary>
/// Server cart of a logged-in user (FR-09). Cart lines are identified by product, prices always come from the
/// catalogue, and quantities cannot exceed stock. Guests keep their cart in the browser and merge it at login.
/// </summary>
public interface ICartService
{
    Task<CartDto> GetAsync(Guid userId, CancellationToken ct = default);
    Task<CartDto> AddAsync(Guid userId, AddCartItemDto dto, CancellationToken ct = default);
    Task<CartDto> UpdateAsync(Guid userId, Guid productId, UpdateCartItemDto dto, CancellationToken ct = default);
    Task<CartDto> RemoveAsync(Guid userId, Guid productId, CancellationToken ct = default);
    Task ClearAsync(Guid userId, CancellationToken ct = default);

    /// <summary>Adds the guest cart to the user's cart, clamping each line to stock instead of failing.</summary>
    Task<CartDto> MergeAsync(Guid userId, MergeCartDto dto, CancellationToken ct = default);

    /// <summary>Prices a guest cart from the catalogue without storing it; unknown products are left out.</summary>
    Task<CartDto> PreviewAsync(MergeCartDto dto, CancellationToken ct = default);
}

public class CartService : ICartService
{
    private readonly ICartRepository _cart;
    private readonly IProductRepository _products;
    private readonly ISystemSettingService _settings;

    public CartService(ICartRepository cart, IProductRepository products, ISystemSettingService settings)
    {
        _cart = cart;
        _products = products;
        _settings = settings;
    }

    public async Task<CartDto> GetAsync(Guid userId, CancellationToken ct = default)
        => await BuildAsync((await _cart.GetByUserAsync(userId, ct)).Select(i => i.ToDto()).ToList(), ct);

    public async Task<CartDto> PreviewAsync(MergeCartDto dto, CancellationToken ct = default)
    {
        var wanted = dto.Items.GroupBy(i => i.ProductId).ToDictionary(g => g.Key, g => g.Sum(i => i.Quantity));
        var products = await _products.GetActiveByIdsAsync(wanted.Keys, ct);
        var lines = dto.Items.Select(i => i.ProductId).Distinct()
            .Select(id => products.FirstOrDefault(p => p.Id == id)?.ToCartLine(wanted[id]))
            .OfType<CartItemDto>()
            .ToList();
        return await BuildAsync(lines, ct);
    }

    private async Task<CartDto> BuildAsync(List<CartItemDto> items, CancellationToken ct)
    {
        var pricing = await _settings.GetShopPricingAsync(ct);
        var amounts = OrderTotals.Calculate(items.Sum(i => i.LineTotal), pricing);

        return new CartDto
        {
            Items = items,
            ItemCount = items.Sum(i => i.Quantity),
            SubTotal = amounts.SubTotal,
            ShippingCost = amounts.ShippingCost,
            Total = amounts.Total,
            VatIncluded = amounts.VatIncluded,
            FreeShippingThreshold = pricing.FreeShippingThresholdRsd,
            CanCheckout = items.Count > 0 && items.All(i => i.IsAvailable)
        };
    }

    public async Task<CartDto> AddAsync(Guid userId, AddCartItemDto dto, CancellationToken ct = default)
    {
        var product = await GetProductAsync(dto.ProductId, ct);
        var existing = await _cart.GetItemAsync(userId, dto.ProductId, ct);
        var quantity = (existing?.Quantity ?? 0) + dto.Quantity;
        EnsureQuantity(product, quantity);

        if (existing != null)
        {
            existing.Quantity = quantity;
            await _cart.UpdateAsync(existing, ct);
        }
        else
        {
            await _cart.AddAsync(new CartItem { UserId = userId, ProductId = dto.ProductId, Quantity = quantity }, ct);
        }
        return await GetAsync(userId, ct);
    }

    public async Task<CartDto> UpdateAsync(Guid userId, Guid productId, UpdateCartItemDto dto, CancellationToken ct = default)
    {
        var item = await _cart.GetItemAsync(userId, productId, ct)
            ?? throw new NotFoundException("Cart item", productId);
        EnsureQuantity(await GetProductAsync(productId, ct), dto.Quantity);

        item.Quantity = dto.Quantity;
        await _cart.UpdateAsync(item, ct);
        return await GetAsync(userId, ct);
    }

    // Idempotent: removing a product that is not in the cart is not an error
    public async Task<CartDto> RemoveAsync(Guid userId, Guid productId, CancellationToken ct = default)
    {
        var item = await _cart.GetItemAsync(userId, productId, ct);
        if (item != null) await _cart.RemoveAsync(item, ct);
        return await GetAsync(userId, ct);
    }

    public Task ClearAsync(Guid userId, CancellationToken ct = default) => _cart.ClearAsync(userId, ct);

    public async Task<CartDto> MergeAsync(Guid userId, MergeCartDto dto, CancellationToken ct = default)
    {
        var wanted = dto.Items
            .GroupBy(i => i.ProductId)
            .ToDictionary(g => g.Key, g => g.Sum(i => i.Quantity));
        var products = (await _products.GetActiveByIdsAsync(wanted.Keys, ct)).ToDictionary(p => p.Id);

        foreach (var (productId, quantity) in wanted)
        {
            // Products removed from the catalogue meanwhile are dropped
            if (!products.TryGetValue(productId, out var product)) continue;

            var existing = await _cart.GetItemAsync(userId, productId, ct);
            var merged = Math.Min((existing?.Quantity ?? 0) + quantity, Math.Min(product.StockQuantity, CartLimits.MaxQuantity));
            if (merged <= 0) continue;

            if (existing != null)
            {
                existing.Quantity = merged;
                await _cart.UpdateAsync(existing, ct);
            }
            else
            {
                await _cart.AddAsync(new CartItem { UserId = userId, ProductId = productId, Quantity = merged }, ct);
            }
        }
        return await GetAsync(userId, ct);
    }

    private async Task<Product> GetProductAsync(Guid productId, CancellationToken ct)
        => (await _products.GetActiveByIdsAsync([productId], ct)).FirstOrDefault()
            ?? throw new NotFoundException("Product", productId);

    private static void EnsureQuantity(Product product, int quantity)
    {
        if (quantity > CartLimits.MaxQuantity)
            throw new ValidationException([$"At most {CartLimits.MaxQuantity} pieces of one product per order."]);
        if (quantity > product.StockQuantity)
            throw new ConflictException(product.StockQuantity > 0
                ? $"Only {product.StockQuantity} pieces of '{product.Name}' are in stock."
                : $"'{product.Name}' is out of stock.");
    }
}
