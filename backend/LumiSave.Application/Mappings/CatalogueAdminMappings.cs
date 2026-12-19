using System.Text.Json;
using LumiSave.Application.DTOs.Admin;
using LumiSave.Domain.Entities;

namespace LumiSave.Application.Mappings;

/// <summary>Product and category mappings of the admin catalogue (FR-14).</summary>
public static class CatalogueAdminMappings
{
    /// <summary>Expects Category to be loaded.</summary>
    public static AdminProductRowDto ToAdminRowDto(this Product p) => new()
    {
        Id = p.Id,
        Name = p.Name,
        Slug = p.Slug,
        SKU = p.SKU,
        CategoryName = p.Category?.Name ?? string.Empty,
        ImageUrl = ProductMappings.FirstImageUrl(p.ImageUrls),
        Price = p.Price,
        CompareAtPrice = p.CompareAtPrice,
        StockQuantity = p.StockQuantity,
        LowStockThreshold = p.LowStockThreshold,
        IsLowStock = p.StockQuantity <= p.LowStockThreshold,
        IsActive = p.IsActive,
        IsFeatured = p.IsFeatured,
        UpdatedAt = p.UpdatedAt ?? p.CreatedAt
    };

    /// <summary>Expects Category to be loaded.</summary>
    public static AdminProductDto ToAdminDto(this Product p) => new()
    {
        Id = p.Id,
        Slug = p.Slug,
        CategoryName = p.Category?.Name ?? string.Empty,
        IsActive = p.IsActive,
        CreatedAt = p.CreatedAt,
        UpdatedAt = p.UpdatedAt ?? p.CreatedAt,
        StockQuantity = p.StockQuantity,
        Name = p.Name,
        SKU = p.SKU,
        CategoryId = p.CategoryId,
        Brand = p.Brand,
        ShortDescription = p.ShortDescription,
        Description = p.Description,
        Price = p.Price,
        CompareAtPrice = p.CompareAtPrice,
        LowStockThreshold = p.LowStockThreshold,
        IsFeatured = p.IsFeatured,
        ImageUrls = ProductMappings.ImageUrlList(p.ImageUrls),
        Specifications = ProductMappings.SpecificationMap(p.Specifications),
        BulbType = p.BulbType,
        SocketType = p.SocketType,
        WattageOld = p.WattageOld,
        WattageLed = p.WattageLed,
        LuminousFlux = p.LuminousFlux,
        ColorTemperature = p.ColorTemperature,
        CRI = p.CRI,
        IsDimmable = p.IsDimmable,
        IsSmartDevice = p.IsSmartDevice,
        SmartHomeCategory = p.SmartHomeCategory,
        SmartProtocol = p.SmartProtocol,
        StandbyWattage = p.StandbyWattage
    };

    /// <summary>
    /// Copies the editable fields onto the entity. Text is trimmed and empty text becomes null; the smart-home fields
    /// are cleared for a product that is not a smart device.
    /// </summary>
    public static void Apply(this SaveProductDto dto, Product p)
    {
        p.Name = dto.Name.Trim();
        p.SKU = dto.SKU.Trim();
        p.CategoryId = dto.CategoryId;
        p.Brand = Clean(dto.Brand);
        p.ShortDescription = Clean(dto.ShortDescription);
        p.Description = dto.Description.Trim();
        p.Price = dto.Price;
        p.CompareAtPrice = dto.CompareAtPrice;
        p.LowStockThreshold = dto.LowStockThreshold;
        p.IsFeatured = dto.IsFeatured;

        var images = dto.ImageUrls.Select(u => u.Trim()).Where(u => u.Length > 0).Distinct().ToList();
        p.ImageUrls = images.Count > 0 ? JsonSerializer.Serialize(images) : null;
        var specs = dto.Specifications
            .Where(kv => !string.IsNullOrWhiteSpace(kv.Key) && !string.IsNullOrWhiteSpace(kv.Value))
            .ToDictionary(kv => kv.Key.Trim(), kv => kv.Value.Trim());
        p.Specifications = specs.Count > 0 ? JsonSerializer.Serialize(specs) : null;

        p.BulbType = Clean(dto.BulbType);
        p.SocketType = Clean(dto.SocketType);
        p.WattageOld = dto.WattageOld;
        p.WattageLed = dto.WattageLed;
        p.LuminousFlux = dto.LuminousFlux;
        p.ColorTemperature = dto.ColorTemperature;
        p.CRI = dto.CRI;
        p.IsDimmable = dto.IsDimmable;

        p.IsSmartDevice = dto.IsSmartDevice;
        p.SmartHomeCategory = dto.IsSmartDevice ? Clean(dto.SmartHomeCategory) : null;
        p.SmartProtocol = dto.IsSmartDevice ? Clean(dto.SmartProtocol) : null;
        p.StandbyWattage = dto.IsSmartDevice ? dto.StandbyWattage : null;
    }

    public static AdminCategoryDto ToAdminDto(this Category c, int productCount, int activeProductCount) => new()
    {
        Id = c.Id,
        Name = c.Name,
        Slug = c.Slug,
        Description = c.Description,
        ImageUrl = c.ImageUrl,
        SortOrder = c.SortOrder,
        ProductCount = productCount,
        ActiveProductCount = activeProductCount
    };

    public static void Apply(this SaveCategoryDto dto, Category c)
    {
        c.Name = dto.Name.Trim();
        c.Description = Clean(dto.Description);
        c.ImageUrl = Clean(dto.ImageUrl);
        c.SortOrder = dto.SortOrder;
    }

    private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
