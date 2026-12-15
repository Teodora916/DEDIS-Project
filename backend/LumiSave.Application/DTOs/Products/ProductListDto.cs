namespace LumiSave.Application.DTOs.Products;

/// <summary>Product as shown in lists, cards and calculator recommendations.</summary>
public class ProductListDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public decimal? CompareAtPrice { get; set; }
    public int StockQuantity { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public string? ImageUrl { get; set; }
    public double AverageRating { get; set; }
    public int ReviewCount { get; set; }
    public bool IsSmartDevice { get; set; }
    public string? SmartProtocol { get; set; }
    public int? WattageLed { get; set; }
    public int? WattageOld { get; set; }
    public bool IsLowStock { get; set; }
    public bool IsFeatured { get; set; }
}
