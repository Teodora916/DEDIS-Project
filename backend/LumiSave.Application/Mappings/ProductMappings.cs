using System.Text.Json;
using LumiSave.Application.DTOs.Products;
using LumiSave.Domain.Entities;

namespace LumiSave.Application.Mappings;

public static class ProductMappings
{
    /// <summary>Expects Category and Reviews to be loaded when rating and category name are needed.</summary>
    public static ProductListDto ToListDto(this Product p) => new()
    {
        Id = p.Id,
        Name = p.Name,
        Slug = p.Slug,
        Price = p.Price,
        CompareAtPrice = p.CompareAtPrice,
        StockQuantity = p.StockQuantity,
        CategoryName = p.Category?.Name ?? string.Empty,
        ImageUrl = FirstImageUrl(p.ImageUrls),
        AverageRating = p.Reviews.Count > 0 ? Math.Round(p.Reviews.Average(r => r.Rating), 1) : 0,
        ReviewCount = p.Reviews.Count,
        IsSmartDevice = p.IsSmartDevice,
        SmartProtocol = p.SmartProtocol,
        WattageLed = p.WattageLed,
        WattageOld = p.WattageOld,
        IsLowStock = p.StockQuantity <= p.LowStockThreshold,
        IsFeatured = p.IsFeatured
    };

    public static List<string> ImageUrlList(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try { return JsonSerializer.Deserialize<List<string>>(json) ?? []; }
        catch (JsonException) { return []; }
    }

    public static string? FirstImageUrl(string? json) => ImageUrlList(json).FirstOrDefault();
}
