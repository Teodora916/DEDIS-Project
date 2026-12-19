using LumiSave.Application.Emails;
using LumiSave.Domain.Entities;
using LumiSave.Domain.Enums;

namespace LumiSave.Tests.Mappings;

public class EmailTemplatesTests
{
    private static Order SampleOrder() => new()
    {
        Id = Guid.Parse("df909c31-0000-0000-0000-000000000000"),
        SubTotal = 1870m,
        ShippingCost = 490m,
        TaxAmount = 393.33m,
        TotalAmount = 2360m,
        ShippingFirstName = "Ana <b>",
        ShippingLastName = "Petrović",
        ShippingAddress = "Bulevar 1 <script>alert(1)</script>",
        ShippingCity = "Novi Sad",
        ShippingPostalCode = "21000",
        ShippingCountry = "Serbia",
        ShippingPhone = "0641234567",
        Items =
        [
            new OrderItem { ProductNameSnapshot = "Philips 10W E27", Quantity = 1, UnitPrice = 690m, TotalPrice = 690m },
            new OrderItem { ProductNameSnapshot = "Ledvance 7W GU10", Quantity = 2, UnitPrice = 590m, TotalPrice = 1180m }
        ]
    };

    [Fact]
    public void Confirmation_lists_items_and_the_paid_total()
    {
        var mail = EmailTemplates.OrderConfirmation(SampleOrder(), "ana@example.com", "http://localhost:5173/orders/x");

        Assert.Equal("ana@example.com", mail.To);
        Assert.Contains("DF909C31", mail.Subject);
        Assert.Contains("2 × Ledvance 7W GU10", mail.Html);
        Assert.Contains("2,360.00 RSD", mail.Html);
        Assert.Contains("Includes VAT: 393.33 RSD", mail.Html);
        Assert.Contains("Total paid: 2,360.00 RSD", mail.Text);
    }

    [Fact]
    public void Customer_input_is_html_encoded()
    {
        var mail = EmailTemplates.OrderConfirmation(SampleOrder(), "ana@example.com", "http://localhost:5173/orders/x");

        Assert.DoesNotContain("<script>", mail.Html);
        Assert.Contains("&lt;script&gt;", mail.Html);
        Assert.Contains("Ana &lt;b&gt;", mail.Html);
    }

    [Fact]
    public void Status_change_says_what_happened_and_escapes_the_name()
    {
        var order = SampleOrder();
        order.Status = OrderStatus.Shipped;
        var mail = EmailTemplates.OrderStatusChanged(order, "ana@example.com", "http://localhost:5173/orders/x");

        Assert.Equal("LumiSave order DF909C31: your order is on its way", mail.Subject);
        Assert.Contains("handed to the courier", mail.Html);
        Assert.Contains("Ana &lt;b&gt;", mail.Html);
        Assert.DoesNotContain("Ana <b>", mail.Html);
        Assert.Contains("http://localhost:5173/orders/x", mail.Text);
    }

    [Theory]
    [InlineData(true, "Your order has been refunded")]
    [InlineData(false, "Part of your payment has been refunded")]
    public void Refund_mail_states_the_amount(bool full, string headline)
    {
        var mail = EmailTemplates.RefundIssued(SampleOrder(), 1180m, full, "ana@example.com", "http://localhost:5173/orders/x");

        Assert.Equal("LumiSave order DF909C31: refund of 1,180.00 RSD", mail.Subject);
        Assert.Contains(headline, mail.Html);
        Assert.Contains("<strong>1,180.00 RSD</strong>", mail.Html);
        Assert.Contains("refunded 1,180.00 RSD", mail.Text);
    }
}
