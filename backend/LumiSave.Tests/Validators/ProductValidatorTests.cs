using LumiSave.Application.DTOs.Admin;
using LumiSave.Application.Mappings;
using LumiSave.Application.Validators;
using LumiSave.Domain.Entities;

namespace LumiSave.Tests.Validators;

/// <summary>Admin product form (FR-14): the rules that keep a product usable by the shop and the calculators.</summary>
public class ProductValidatorTests
{
    private static CreateProductDto Valid() => new()
    {
        Name = "LED bulb 9 W E27",
        SKU = "LED-E27-9W",
        CategoryId = Guid.NewGuid(),
        Description = "Warm white LED bulb.",
        Price = 590m,
        StockQuantity = 10,
        BulbType = "Incandescent",
        WattageOld = 60,
        WattageLed = 9,
        ImageUrls = ["https://example.com/a.png", "/images/b.png"]
    };

    private static IEnumerable<string> Errors(CreateProductDto dto)
        => new CreateProductValidator().Validate(dto).Errors.Select(e => e.PropertyName);

    [Fact]
    public void A_complete_product_is_valid() => Assert.Empty(Errors(Valid()));

    [Fact]
    public void Old_price_must_be_higher_than_the_price()
    {
        var dto = Valid();
        dto.CompareAtPrice = 500m;
        Assert.Contains(nameof(dto.CompareAtPrice), Errors(dto));
    }

    [Fact]
    public void Unknown_bulb_type_is_rejected_because_the_LED_calculator_could_not_match_it()
    {
        var dto = Valid();
        dto.BulbType = "Candle";
        Assert.Contains(nameof(dto.BulbType), Errors(dto));
    }

    [Fact]
    public void LED_wattage_must_be_lower_than_the_replaced_bulb()
    {
        var dto = Valid();
        dto.WattageLed = 60;
        Assert.Contains(nameof(dto.WattageLed), Errors(dto));
    }

    [Fact]
    public void Smart_device_needs_a_smart_home_category()
    {
        var dto = Valid();
        dto.IsSmartDevice = true;
        Assert.Contains(nameof(dto.SmartHomeCategory), Errors(dto));

        dto.SmartHomeCategory = "SmartPlug";
        Assert.DoesNotContain(nameof(dto.SmartHomeCategory), Errors(dto));
    }

    [Theory]
    [InlineData("javascript:alert(1)")]
    [InlineData("//evil.example/x.png")]
    [InlineData("ftp://example.com/x.png")]
    public void Image_must_be_http_or_a_local_path(string url)
    {
        var dto = Valid();
        dto.ImageUrls = [url];
        Assert.Contains(Errors(dto), p => p.StartsWith(nameof(dto.ImageUrls)));
    }

    [Fact]
    public void Apply_trims_text_and_clears_smart_fields_of_a_plain_product()
    {
        var dto = Valid();
        dto.Name = "  LED bulb  ";
        dto.Brand = "   ";
        dto.SmartHomeCategory = "SmartPlug";
        dto.ImageUrls = ["/a.png", " ", "/a.png"];
        dto.Specifications = new() { ["Lifetime"] = "25000 h", [""] = "x" };

        var product = new Product();
        dto.Apply(product);

        Assert.Equal("LED bulb", product.Name);
        Assert.Null(product.Brand);
        Assert.Null(product.SmartHomeCategory);
        Assert.Equal("[\"/a.png\"]", product.ImageUrls);
        Assert.Equal("{\"Lifetime\":\"25000 h\"}", product.Specifications);
    }
}
