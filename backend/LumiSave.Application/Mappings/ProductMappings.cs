using System.Text.Json;
using LumiSave.Application.DTOs.Products;
using LumiSave.Domain.Entities;

namespace LumiSave.Application.Mappings;

public static class ProductMappings
{
    /// <summary>Expects Category and Reviews to be loaded when rating and category name are needed.</summary>
    public static ProductListDto ToListDto(this Product p) => FillList(p, new ProductListDto());

    /// <summary>Expects Category and Reviews to be loaded.</summary>
    public static ProductDetailDto ToDetailDto(this Product p)
    {
        var dto = FillList(p, new ProductDetailDto());
        dto.Description = p.Description;
        dto.ShortDescription = p.ShortDescription;
        dto.SKU = p.SKU;
        dto.Brand = p.Brand;
        dto.CategorySlug = p.Category?.Slug ?? string.Empty;
        dto.ImageUrls = ImageUrlList(p.ImageUrls);
        dto.Specifications = SpecificationMap(p.Specifications);
        dto.SocketType = p.SocketType;
        dto.BulbType = p.BulbType;
        dto.ColorTemperature = p.ColorTemperature;
        dto.LuminousFlux = p.LuminousFlux;
        dto.CRI = p.CRI;
        dto.IsDimmable = p.IsDimmable;
        dto.StandbyWattage = p.StandbyWattage;
        dto.SmartHomeCategory = p.SmartHomeCategory;
        return dto;
    }

    private static T FillList<T>(Product p, T dto) where T : ProductListDto
    {
        dto.Id = p.Id;
        dto.Name = p.Name;
        dto.Slug = p.Slug;
        dto.Price = p.Price;
        dto.CompareAtPrice = p.CompareAtPrice;
        dto.StockQuantity = p.StockQuantity;
        dto.CategoryName = p.Category?.Name ?? string.Empty;
        dto.ImageUrl = FirstImageUrl(p.ImageUrls);
        dto.AverageRating = p.Reviews.Count > 0 ? Math.Round(p.Reviews.Average(r => r.Rating), 1) : 0;
        dto.ReviewCount = p.Reviews.Count;
        dto.IsSmartDevice = p.IsSmartDevice;
        dto.SmartProtocol = p.SmartProtocol;
        dto.WattageLed = p.WattageLed;
        dto.WattageOld = p.WattageOld;
        dto.IsLowStock = p.StockQuantity <= p.LowStockThreshold;
        dto.IsFeatured = p.IsFeatured;
        return dto;
    }

    public static List<string> ImageUrlList(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try { return JsonSerializer.Deserialize<List<string>>(json) ?? []; }
        catch (JsonException) { return []; }
    }

    public static string? FirstImageUrl(string? json) => ImageUrlList(json).FirstOrDefault();

    /// <summary>The Specifications JSON object as text pairs; numbers and booleans are kept as written.</summary>
    public static Dictionary<string, string> SpecificationMap(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try
        {
            var values = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(json) ?? [];
            return values.ToDictionary(
                kv => kv.Key,
                kv => kv.Value.ValueKind == JsonValueKind.String ? kv.Value.GetString() ?? string.Empty : kv.Value.GetRawText());
        }
        catch (JsonException) { return []; }
    }
}
