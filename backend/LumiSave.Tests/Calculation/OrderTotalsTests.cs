using LumiSave.Application.Calculation;

namespace LumiSave.Tests.Calculation;

/// <summary>Cart and checkout totals with the default shop settings: 490 RSD delivery, free from 5,000 RSD, 20 % VAT.</summary>
public class OrderTotalsTests
{
    private static readonly ShopPricing Pricing = ShopPricing.Default;

    [Fact]
    public void Below_threshold_pays_delivery()
    {
        var a = OrderTotals.Calculate(4_999m, Pricing);
        Assert.Equal(490m, a.ShippingCost);
        Assert.Equal(5_489m, a.Total);
    }

    [Fact]
    public void Delivery_is_free_from_the_threshold()
    {
        var a = OrderTotals.Calculate(5_000m, Pricing);
        Assert.Equal(0m, a.ShippingCost);
        Assert.Equal(5_000m, a.Total);
    }

    [Fact]
    public void Vat_is_contained_in_the_price_not_added()
    {
        // 6,000 RSD incl. 20 % VAT: 6,000 * 0.2 / 1.2 = 1,000
        var a = OrderTotals.Calculate(6_000m, Pricing);
        Assert.Equal(6_000m, a.Total);
        Assert.Equal(1_000m, a.VatIncluded);
    }

    [Fact]
    public void Empty_cart_costs_nothing()
    {
        var a = OrderTotals.Calculate(0m, Pricing);
        Assert.Equal(0m, a.ShippingCost);
        Assert.Equal(0m, a.Total);
    }
}
