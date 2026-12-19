namespace LumiSave.Application.DTOs.Admin;

/// <summary>Query string of GET /api/admin/products.</summary>
public class AdminProductQueryDto
{
    public const int MaxPageSize = 50;
    public static readonly string[] Statuses = ["all", "active", "inactive"];

    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    /// <summary>Name, SKU or brand.</summary>
    public string? Search { get; set; }
    public Guid? CategoryId { get; set; }
    /// <summary>all (default), active or inactive.</summary>
    public string? Status { get; set; }
    public bool LowStock { get; set; }
}

/// <summary>One row of the admin product table.</summary>
public class AdminProductRowDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string SKU { get; set; } = string.Empty;
    public string CategoryName { get; set; } = string.Empty;
    public string? ImageUrl { get; set; }
    public decimal Price { get; set; }
    public decimal? CompareAtPrice { get; set; }
    public int StockQuantity { get; set; }
    public int LowStockThreshold { get; set; }
    public bool IsLowStock { get; set; }
    public bool IsActive { get; set; }
    public bool IsFeatured { get; set; }
    public DateTime UpdatedAt { get; set; }
}

/// <summary>Editable product fields (PUT). Stock is changed only through PATCH .../stock.</summary>
public class SaveProductDto
{
    public string Name { get; set; } = string.Empty;
    public string SKU { get; set; } = string.Empty;
    public Guid CategoryId { get; set; }
    public string? Brand { get; set; }
    public string? ShortDescription { get; set; }
    public string Description { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public decimal? CompareAtPrice { get; set; }
    public int LowStockThreshold { get; set; } = 5;
    public bool IsFeatured { get; set; }
    public List<string> ImageUrls { get; set; } = [];
    public Dictionary<string, string> Specifications { get; set; } = [];

    // LED
    public string? BulbType { get; set; }
    public string? SocketType { get; set; }
    public int? WattageOld { get; set; }
    public int? WattageLed { get; set; }
    public int? LuminousFlux { get; set; }
    public int? ColorTemperature { get; set; }
    public int? CRI { get; set; }
    public bool IsDimmable { get; set; }

    // Smart home
    public bool IsSmartDevice { get; set; }
    public string? SmartHomeCategory { get; set; }
    public string? SmartProtocol { get; set; }
    public decimal? StandbyWattage { get; set; }
}

/// <summary>New product (POST): the editable fields plus the opening stock.</summary>
public class CreateProductDto : SaveProductDto
{
    public int StockQuantity { get; set; }
}

/// <summary>Product as the admin edit form loads it.</summary>
public class AdminProductDto : CreateProductDto
{
    public Guid Id { get; set; }
    public string Slug { get; set; } = string.Empty;
    public string CategoryName { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

/// <summary>Hides a product from the shop or shows it again.</summary>
public class SetProductActiveDto
{
    public bool IsActive { get; set; }
}

/// <summary>Goods received (positive) or written off (negative).</summary>
public class AdjustStockDto
{
    public int Change { get; set; }
}

public class ProductStockDto
{
    public Guid ProductId { get; set; }
    public int StockQuantity { get; set; }
    public bool IsLowStock { get; set; }
}

public class AdminCategoryDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? ImageUrl { get; set; }
    public int SortOrder { get; set; }
    /// <summary>All products of the category, hidden ones included.</summary>
    public int ProductCount { get; set; }
    public int ActiveProductCount { get; set; }
}

public class SaveCategoryDto
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? ImageUrl { get; set; }
    public int SortOrder { get; set; }
}
