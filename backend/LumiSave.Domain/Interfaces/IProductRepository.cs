using LumiSave.Domain.Entities;

namespace LumiSave.Domain.Interfaces;

/// <summary>Sort orders of the public catalogue.</summary>
public static class ProductSort
{
    public const string Featured = "featured";
    public const string PriceAsc = "price-asc";
    public const string PriceDesc = "price-desc";
    public const string Name = "name";
    public const string Newest = "newest";
    public const string Rating = "rating";

    public static readonly string[] All = [Featured, PriceAsc, PriceDesc, Name, Newest, Rating];
}

/// <summary>Filters, sort and page of a catalogue query (FR-08).</summary>
public sealed record ProductQuery(
    int Page = 1,
    int PageSize = 12,
    string? Search = null,
    string? CategorySlug = null,
    decimal? MinPrice = null,
    decimal? MaxPrice = null,
    bool? IsSmartDevice = null,
    string? SmartProtocol = null,
    string? BulbType = null,
    bool InStockOnly = false,
    string Sort = ProductSort.Featured);

public interface IProductRepository : IRepository<Product>
{
    /// <summary>One page of active products with category and reviews, and the total number of matches.</summary>
    Task<(IReadOnlyList<Product> Items, int TotalCount)> GetPagedAsync(ProductQuery query, CancellationToken ct = default);

    /// <summary>An active product with category and reviews, or null.</summary>
    Task<Product?> GetDetailsByIdAsync(Guid id, CancellationToken ct = default);

    /// <summary>An active product with category and reviews, or null.</summary>
    Task<Product?> GetDetailsBySlugAsync(string slug, CancellationToken ct = default);

    /// <summary>The active products among the given ids (unknown or inactive ids are left out).</summary>
    Task<IReadOnlyList<Product>> GetActiveByIdsAsync(IEnumerable<Guid> ids, CancellationToken ct = default);

    /// <summary>Active LED products that replace the given bulb, closest old wattage first.</summary>
    Task<IReadOnlyList<Product>> GetLedReplacementsAsync(string bulbType, int wattageOld, int take, CancellationToken ct = default);

    /// <summary>Active smart devices of one smart-home category (SmartPlug, Thermostat, ...).</summary>
    Task<IReadOnlyList<Product>> GetSmartDevicesByCategoryAsync(string smartHomeCategory, int take, CancellationToken ct = default);

    /// <summary>
    /// Takes sold items out of stock in one UPDATE (also for inactive products). Returns false when there was not
    /// enough stock; the stock is then set to zero.
    /// </summary>
    Task<bool> DecreaseStockAsync(Guid productId, int quantity, CancellationToken ct = default);
}
