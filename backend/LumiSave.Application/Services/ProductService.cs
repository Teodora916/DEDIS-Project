using LumiSave.Application.DTOs.Common;
using LumiSave.Application.DTOs.Products;
using LumiSave.Application.Mappings;
using LumiSave.Domain.Exceptions;
using LumiSave.Domain.Interfaces;

namespace LumiSave.Application.Services;

/// <summary>Public catalogue (FR-08). Inactive products are never returned.</summary>
public interface IProductService
{
    Task<PagedResultDto<ProductListDto>> GetPagedAsync(ProductFilterDto filter, CancellationToken ct = default);
    Task<ProductDetailDto> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<ProductDetailDto> GetBySlugAsync(string slug, CancellationToken ct = default);
}

public class ProductService : IProductService
{
    private readonly IProductRepository _products;

    public ProductService(IProductRepository products) => _products = products;

    public async Task<PagedResultDto<ProductListDto>> GetPagedAsync(ProductFilterDto filter, CancellationToken ct = default)
    {
        var query = new ProductQuery(
            Page: filter.Page,
            PageSize: filter.PageSize,
            Search: filter.Search,
            CategorySlug: filter.Category,
            MinPrice: filter.MinPrice,
            MaxPrice: filter.MaxPrice,
            IsSmartDevice: filter.IsSmartDevice,
            SmartProtocol: filter.Protocol,
            BulbType: filter.BulbType,
            InStockOnly: filter.InStock,
            Sort: string.IsNullOrWhiteSpace(filter.Sort) ? ProductSort.Featured : filter.Sort);

        var (items, total) = await _products.GetPagedAsync(query, ct);
        return new PagedResultDto<ProductListDto>
        {
            Items = items.Select(p => p.ToListDto()).ToList(),
            TotalCount = total,
            Page = filter.Page,
            PageSize = filter.PageSize
        };
    }

    public async Task<ProductDetailDto> GetByIdAsync(Guid id, CancellationToken ct = default)
        => (await _products.GetDetailsByIdAsync(id, ct) ?? throw new NotFoundException("Product", id)).ToDetailDto();

    public async Task<ProductDetailDto> GetBySlugAsync(string slug, CancellationToken ct = default)
        => (await _products.GetDetailsBySlugAsync(slug, ct)
            ?? throw new NotFoundException($"Product '{slug}' was not found.")).ToDetailDto();
}
