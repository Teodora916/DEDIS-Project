namespace LumiSave.Application.DTOs.Products;

/// <summary>Everything the product page shows (FR-08).</summary>
public class ProductDetailDto : ProductListDto
{
    public string Description { get; set; } = string.Empty;
    public string? ShortDescription { get; set; }
    public string SKU { get; set; } = string.Empty;
    public string? Brand { get; set; }
    public string CategorySlug { get; set; } = string.Empty;
    public List<string> ImageUrls { get; set; } = [];
    public Dictionary<string, string> Specifications { get; set; } = [];
    public string? SocketType { get; set; }
    public string? BulbType { get; set; }
    public int? ColorTemperature { get; set; }
    public int? LuminousFlux { get; set; }
    public int? CRI { get; set; }
    public bool IsDimmable { get; set; }
    public decimal? StandbyWattage { get; set; }
    public string? SmartHomeCategory { get; set; }
}

/// <summary>Query string of GET /api/products.</summary>
public class ProductFilterDto
{
    public const int MaxPageSize = 48;

    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 12;
    public string? Search { get; set; }
    /// <summary>Category slug.</summary>
    public string? Category { get; set; }
    public decimal? MinPrice { get; set; }
    public decimal? MaxPrice { get; set; }
    public bool? IsSmartDevice { get; set; }
    public string? Protocol { get; set; }
    public string? BulbType { get; set; }
    public bool InStock { get; set; }
    /// <summary>featured (default), price-asc, price-desc, name, newest or rating.</summary>
    public string? Sort { get; set; }
}
