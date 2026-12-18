using LumiSave.Application.Interfaces;

namespace LumiSave.Tests.Calculation;

/// <summary>Stripe treats RSD as a two-decimal currency: amounts go in para, and the webhook compares them with the order total.</summary>
public class StripeAmountTests
{
    [Theory]
    [InlineData("3050", 305000)]
    [InlineData("590.00", 59000)]
    [InlineData("508.335", 50834)]
    [InlineData("0", 0)]
    public void Amounts_are_sent_in_para(string rsd, long expected)
        => Assert.Equal(expected, IStripeService.ToMinorUnits(decimal.Parse(rsd, System.Globalization.CultureInfo.InvariantCulture)));
}
