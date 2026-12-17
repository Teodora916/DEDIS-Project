namespace LumiSave.Application.Calculation;

/// <summary>Delivery and VAT parameters of the shop, stored in SystemSettings.</summary>
public sealed record ShopPricing(decimal ShippingCostRsd, decimal FreeShippingThresholdRsd, decimal VatRate)
{
    public static ShopPricing Default { get; } = new(490m, 5000m, 0.20m);
}

/// <summary>Amounts of a cart or an order.</summary>
public sealed record OrderAmounts(decimal SubTotal, decimal ShippingCost, decimal Total, decimal VatIncluded);

/// <summary>
/// Totals shared by the cart and checkout, so both always show the same amounts. Product prices are retail
/// prices that already include VAT (as Serbian law requires for consumers); VAT is only shown, never added.
/// </summary>
public static class OrderTotals
{
    public static OrderAmounts Calculate(decimal subTotal, ShopPricing pricing)
    {
        var shipping = subTotal <= 0 || subTotal >= pricing.FreeShippingThresholdRsd ? 0m : pricing.ShippingCostRsd;
        var total = subTotal + shipping;
        var vat = pricing.VatRate > 0 ? total * pricing.VatRate / (1 + pricing.VatRate) : 0m;
        return new OrderAmounts(subTotal, shipping, total, Math.Round(vat, 2));
    }
}
