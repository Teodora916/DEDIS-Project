using FluentValidation;
using LumiSave.Application.Catalogue;
using LumiSave.Application.DTOs.Admin;

namespace LumiSave.Application.Validators;

public class AdminProductQueryValidator : AbstractValidator<AdminProductQueryDto>
{
    public AdminProductQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, AdminProductQueryDto.MaxPageSize);
        RuleFor(x => x.Search).MaximumLength(100);
        RuleFor(x => x.Status)
            .Must(s => AdminProductQueryDto.Statuses.Contains(s))
            .When(x => !string.IsNullOrWhiteSpace(x.Status))
            .WithMessage($"Status must be one of: {string.Join(", ", AdminProductQueryDto.Statuses)}.");
    }
}

/// <summary>Rules shared by creating and editing a product.</summary>
public abstract class ProductFieldRules<T> : AbstractValidator<T> where T : SaveProductDto
{
    protected ProductFieldRules()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(300);
        RuleFor(x => x.SKU).NotEmpty().MaximumLength(100)
            .Matches("^[A-Za-z0-9._/-]+$").WithMessage("SKU may contain only letters, digits and . _ / -");
        RuleFor(x => x.CategoryId).NotEmpty();
        RuleFor(x => x.Brand).MaximumLength(100);
        RuleFor(x => x.ShortDescription).MaximumLength(300);
        RuleFor(x => x.Description).NotEmpty().MaximumLength(5000);
        RuleFor(x => x.Price).GreaterThan(0).LessThan(10_000_000);
        RuleFor(x => x.CompareAtPrice)
            .GreaterThan(x => x.Price).When(x => x.CompareAtPrice.HasValue)
            .WithMessage("The old price must be higher than the price.");
        RuleFor(x => x.LowStockThreshold).InclusiveBetween(0, 10_000);

        RuleFor(x => x.ImageUrls).Must(l => l.Count <= 10).WithMessage("At most 10 images.");
        RuleForEach(x => x.ImageUrls).MaximumLength(500)
            .Must(CatalogueUrl.IsValid).WithMessage("An image must be an http(s) URL or a path starting with /.");
        RuleFor(x => x.Specifications).Must(d => d.Count <= 30).WithMessage("At most 30 specifications.");
        RuleForEach(x => x.Specifications).ChildRules(kv =>
        {
            kv.RuleFor(e => e.Key).MaximumLength(60);
            kv.RuleFor(e => e.Value).MaximumLength(200);
        });

        RuleFor(x => x.BulbType)
            .Must(b => CatalogueValues.BulbTypes.Contains(b!)).When(x => !string.IsNullOrWhiteSpace(x.BulbType))
            .WithMessage($"Bulb type must be one of: {string.Join(", ", CatalogueValues.BulbTypes)}.");
        RuleFor(x => x.SocketType).MaximumLength(20);
        RuleFor(x => x.WattageOld).InclusiveBetween(1, 500);
        RuleFor(x => x.WattageLed).InclusiveBetween(1, 200);
        RuleFor(x => x.WattageLed)
            .LessThan(x => x.WattageOld).When(x => x.WattageLed.HasValue && x.WattageOld.HasValue)
            .WithMessage("The LED wattage must be lower than the wattage of the bulb it replaces.");
        RuleFor(x => x.LuminousFlux).InclusiveBetween(1, 20_000);
        RuleFor(x => x.ColorTemperature).InclusiveBetween(1500, 10_000);
        RuleFor(x => x.CRI).InclusiveBetween(0, 100);

        When(x => x.IsSmartDevice, () =>
        {
            RuleFor(x => x.SmartHomeCategory)
                .NotEmpty()
                .Must(c => CatalogueValues.SmartHomeCategories.Contains(c))
                .WithMessage($"Smart-home category must be one of: {string.Join(", ", CatalogueValues.SmartHomeCategories)}.");
            RuleFor(x => x.SmartProtocol)
                .Must(p => CatalogueValues.SmartProtocols.Contains(p)).When(x => !string.IsNullOrWhiteSpace(x.SmartProtocol))
                .WithMessage($"Protocol must be one of: {string.Join(", ", CatalogueValues.SmartProtocols)}.");
            RuleFor(x => x.StandbyWattage).InclusiveBetween(0, 50);
        });
    }
}

public class SaveProductValidator : ProductFieldRules<SaveProductDto> { }

public class CreateProductValidator : ProductFieldRules<CreateProductDto>
{
    public CreateProductValidator()
    {
        RuleFor(x => x.StockQuantity).InclusiveBetween(0, 100_000);
    }
}

public class AdjustStockValidator : AbstractValidator<AdjustStockDto>
{
    public AdjustStockValidator()
    {
        RuleFor(x => x.Change).NotEqual(0).InclusiveBetween(-100_000, 100_000);
    }
}

public class SaveCategoryValidator : AbstractValidator<SaveCategoryDto>
{
    public SaveCategoryValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Description).MaximumLength(1000);
        RuleFor(x => x.ImageUrl).MaximumLength(500)
            .Must(CatalogueUrl.IsValid).When(x => !string.IsNullOrWhiteSpace(x.ImageUrl))
            .WithMessage("The image must be an http(s) URL or a path starting with /.");
        RuleFor(x => x.SortOrder).InclusiveBetween(0, 1000);
    }
}

internal static class CatalogueUrl
{
    /// <summary>An absolute http(s) URL, or a path on our own site ("/images/...").</summary>
    public static bool IsValid(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return true;
        var v = value.Trim();
        if (v.StartsWith('/') && !v.StartsWith("//")) return true;
        return Uri.TryCreate(v, UriKind.Absolute, out var uri) && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
    }
}
