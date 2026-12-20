using LumiSave.Application.DTOs.Admin;
using LumiSave.Application.DTOs.Common;
using LumiSave.Application.Mappings;
using LumiSave.Domain.Entities;
using LumiSave.Domain.Exceptions;
using LumiSave.Domain.Helpers;
using LumiSave.Domain.Interfaces;

namespace LumiSave.Application.Services;

/// <summary>
/// Product management for the admin (FR-13). Products are never deleted, because orders keep pointing at them:
/// a product taken out of the range is hidden from the shop (IsActive = false) and can be shown again.
/// </summary>
public interface IAdminProductService
{
    Task<PagedResultDto<AdminProductRowDto>> GetPagedAsync(AdminProductQueryDto query, CancellationToken ct = default);
    Task<AdminProductDto> GetAsync(Guid id, CancellationToken ct = default);
    Task<AdminProductDto> CreateAsync(CreateProductDto dto, CancellationToken ct = default);
    Task<AdminProductDto> UpdateAsync(Guid id, SaveProductDto dto, CancellationToken ct = default);
    Task<AdminProductDto> SetActiveAsync(Guid id, bool isActive, CancellationToken ct = default);
    Task<ProductStockDto> AdjustStockAsync(Guid id, int change, CancellationToken ct = default);
}

public class AdminProductService : IAdminProductService
{
    private readonly IProductRepository _products;
    private readonly ICategoryRepository _categories;

    public AdminProductService(IProductRepository products, ICategoryRepository categories)
    {
        _products = products;
        _categories = categories;
    }

    public async Task<PagedResultDto<AdminProductRowDto>> GetPagedAsync(AdminProductQueryDto q, CancellationToken ct = default)
    {
        var query = new AdminProductQuery(
            Page: q.Page,
            PageSize: q.PageSize,
            Search: q.Search,
            CategoryId: q.CategoryId,
            IsActive: q.Status switch { "active" => true, "inactive" => false, _ => null },
            LowStockOnly: q.LowStock);

        var (items, total) = await _products.GetAdminPagedAsync(query, ct);
        return new PagedResultDto<AdminProductRowDto>
        {
            Items = items.Select(p => p.ToAdminRowDto()).ToList(),
            TotalCount = total,
            Page = q.Page,
            PageSize = q.PageSize
        };
    }

    public async Task<AdminProductDto> GetAsync(Guid id, CancellationToken ct = default)
        => (await _products.GetAdminDetailsAsync(id, ct) ?? throw new NotFoundException("Product", id)).ToAdminDto();

    public async Task<AdminProductDto> CreateAsync(CreateProductDto dto, CancellationToken ct = default)
    {
        await EnsureCategoryAsync(dto.CategoryId, ct);
        await EnsureSkuFreeAsync(dto.SKU, null, ct);

        var product = new Product { IsActive = true, StockQuantity = dto.StockQuantity };
        dto.Apply(product);
        product.Slug = await UniqueSlugAsync(product.Name, null, ct);

        await _products.AddAsync(product, ct);
        return await GetAsync(product.Id, ct);
    }

    public async Task<AdminProductDto> UpdateAsync(Guid id, SaveProductDto dto, CancellationToken ct = default)
    {
        var product = await _products.GetForUpdateAsync(id, ct) ?? throw new NotFoundException("Product", id);
        await EnsureCategoryAsync(dto.CategoryId, ct);
        await EnsureSkuFreeAsync(dto.SKU, id, ct);

        var nameChanged = product.Name != dto.Name.Trim();
        dto.Apply(product);
        if (nameChanged) product.Slug = await UniqueSlugAsync(product.Name, id, ct);

        await _products.UpdateAsync(product, ct);
        return await GetAsync(id, ct);
    }

    public async Task<AdminProductDto> SetActiveAsync(Guid id, bool isActive, CancellationToken ct = default)
    {
        var product = await _products.GetForUpdateAsync(id, ct) ?? throw new NotFoundException("Product", id);
        if (product.IsActive != isActive)
        {
            product.IsActive = isActive;
            await _products.UpdateAsync(product, ct);
        }
        return await GetAsync(id, ct);
    }

    public async Task<ProductStockDto> AdjustStockAsync(Guid id, int change, CancellationToken ct = default)
    {
        var product = await _products.GetAdminDetailsAsync(id, ct) ?? throw new NotFoundException("Product", id);
        var stock = await _products.AdjustStockAsync(id, change, ct)
            ?? throw new ConflictException($"The stock of '{product.Name}' cannot drop below zero.");
        return new ProductStockDto
        {
            ProductId = id,
            StockQuantity = stock,
            IsLowStock = stock <= product.LowStockThreshold
        };
    }

    private async Task EnsureCategoryAsync(Guid categoryId, CancellationToken ct)
    {
        if (!await _categories.ExistsAsync(categoryId, ct))
            throw new ValidationException(["The selected category does not exist."]);
    }

    private async Task EnsureSkuFreeAsync(string sku, Guid? exceptId, CancellationToken ct)
    {
        if (await _products.SkuExistsAsync(sku.Trim(), exceptId, ct))
            throw new ConflictException($"SKU '{sku.Trim()}' is already used by another product.");
    }

    /// <summary>Slug from the name; "-2", "-3", ... is added when another product (hidden ones too) has it.</summary>
    private async Task<string> UniqueSlugAsync(string name, Guid? exceptId, CancellationToken ct)
    {
        var baseSlug = SlugHelper.GenerateSlug(name);
        if (baseSlug.Length == 0) baseSlug = "product";
        if (baseSlug.Length > 280) baseSlug = baseSlug[..280].TrimEnd('-');

        var slug = baseSlug;
        for (var n = 2; await _products.SlugExistsAsync(slug, exceptId, ct); n++)
            slug = $"{baseSlug}-{n}";
        return slug;
    }
}
