using System.Globalization;
using System.Net;
using System.Text;
using LumiSave.Application.Interfaces;
using LumiSave.Application.Mappings;
using LumiSave.Domain.Entities;
using LumiSave.Domain.Enums;

namespace LumiSave.Application.Emails;

/// <summary>
/// Transactional emails (TB-8). Plain functions, so they can be tested without SMTP. Everything the customer
/// typed (names, address, notes) is HTML-encoded.
/// </summary>
public static class EmailTemplates
{
    private static readonly CultureInfo Money = CultureInfo.InvariantCulture;

    /// <summary>Sent once, when the webhook marks the order as paid. Expects Items to be loaded.</summary>
    public static EmailMessage OrderConfirmation(Order order, string toEmail, string orderUrl)
    {
        var number = OrderMappings.Number(order.Id);
        var name = order.ShippingFirstName;

        var rows = new StringBuilder();
        foreach (var item in order.Items)
        {
            rows.Append($"""
                <tr>
                  <td style="padding:6px 0">{item.Quantity} × {E(item.ProductNameSnapshot)}</td>
                  <td style="padding:6px 0;text-align:right;white-space:nowrap">{Rsd(item.TotalPrice)}</td>
                </tr>
                """);
        }

        var html = Layout($"Thank you for your order, {E(name)}!", $"""
            <p>We have received your payment for order <strong>{number}</strong>.</p>
            <table style="width:100%;border-collapse:collapse;font-size:14px">
              {rows}
              <tr><td style="padding:6px 0;border-top:1px solid #e5e7eb">Products</td>
                  <td style="padding:6px 0;border-top:1px solid #e5e7eb;text-align:right">{Rsd(order.SubTotal)}</td></tr>
              <tr><td style="padding:6px 0">Delivery</td>
                  <td style="padding:6px 0;text-align:right">{(order.ShippingCost == 0 ? "Free" : Rsd(order.ShippingCost))}</td></tr>
              <tr><td style="padding:6px 0;font-weight:bold">Total paid</td>
                  <td style="padding:6px 0;text-align:right;font-weight:bold">{Rsd(order.TotalAmount)}</td></tr>
              <tr><td colspan="2" style="padding:0;color:#6b7280;font-size:12px;text-align:right">Includes VAT: {Rsd(order.TaxAmount)}</td></tr>
            </table>
            <p style="margin-top:20px"><strong>Delivery to</strong><br>
              {E(order.ShippingFirstName)} {E(order.ShippingLastName)}<br>
              {E(order.ShippingAddress)}<br>
              {E(order.ShippingPostalCode)} {E(order.ShippingCity)}, {E(order.ShippingCountry)}<br>
              {E(order.ShippingPhone)}</p>
            <p>We will let you know when the order ships.</p>
            {Button(orderUrl, "View your order")}
            """);

        var text = new StringBuilder()
            .AppendLine($"Thank you for your order, {name}!")
            .AppendLine($"We have received your payment for order {number}.")
            .AppendLine();
        foreach (var item in order.Items)
            text.AppendLine($"{item.Quantity} x {item.ProductNameSnapshot}: {Rsd(item.TotalPrice)}");
        text.AppendLine($"Delivery: {(order.ShippingCost == 0 ? "Free" : Rsd(order.ShippingCost))}")
            .AppendLine($"Total paid: {Rsd(order.TotalAmount)} (includes VAT {Rsd(order.TaxAmount)})")
            .AppendLine()
            .AppendLine($"Your order: {orderUrl}");

        return new EmailMessage(toEmail, $"{order.ShippingFirstName} {order.ShippingLastName}",
            $"LumiSave order {number} confirmed", html, text.ToString());
    }

    /// <summary>Sent when the admin moves a paid order to the next fulfilment step (TB-8).</summary>
    public static EmailMessage OrderStatusChanged(Order order, string toEmail, string orderUrl)
    {
        var number = OrderMappings.Number(order.Id);
        var (headline, sentence) = order.Status switch
        {
            OrderStatus.Processing => ("We are preparing your order", "Your order is being packed."),
            OrderStatus.Shipped => ("Your order is on its way", "Your order has been handed to the courier."),
            OrderStatus.Delivered => ("Your order has been delivered", "The courier reports that your order was delivered."),
            OrderStatus.Completed => ("Your order is complete", "Thank you for shopping with LumiSave."),
            _ => ("Your order was updated", $"Its status is now {order.Status}.")
        };

        var html = Layout(E(headline), $"""
            <p>Hello {E(order.ShippingFirstName)},</p>
            <p>{E(sentence)}</p>
            <p>Order <strong>{number}</strong> · {Rsd(order.TotalAmount)}</p>
            {Button(orderUrl, "View your order")}
            """);
        var text = $"Hello {order.ShippingFirstName},\n\n{sentence}\nOrder {number} · {Rsd(order.TotalAmount)}\n\nYour order: {orderUrl}\n";

        return new EmailMessage(toEmail, $"{order.ShippingFirstName} {order.ShippingLastName}",
            $"LumiSave order {number}: {headline.ToLowerInvariant()}", html, text);
    }

    /// <summary>Sent after the admin refunds an order, fully or in part (FR-16, TB-8).</summary>
    public static EmailMessage RefundIssued(Order order, decimal amount, bool full, string toEmail, string orderUrl)
    {
        var number = OrderMappings.Number(order.Id);
        var what = full ? "Your order has been refunded" : "Part of your payment has been refunded";
        var html = Layout(E(what), $"""
            <p>Hello {E(order.ShippingFirstName)},</p>
            <p>We have refunded <strong>{Rsd(amount)}</strong> for order <strong>{number}</strong> to the card you paid with.
               Depending on your bank it can take 5–10 days to appear on your statement.</p>
            {Button(orderUrl, "View your order")}
            """);
        var text = $"Hello {order.ShippingFirstName},\n\nWe have refunded {Rsd(amount)} for order {number} to the card you paid with.\n" +
                   $"Depending on your bank it can take 5-10 days to appear on your statement.\n\nYour order: {orderUrl}\n";
        return new EmailMessage(toEmail, $"{order.ShippingFirstName} {order.ShippingLastName}",
            $"LumiSave order {number}: refund of {Rsd(amount)}", html, text);
    }

    private static string Layout(string title, string body) => $"""
        <!DOCTYPE html>
        <html><body style="margin:0;padding:24px;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#111827">
          <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px">
            <div style="font-size:20px;font-weight:bold;color:#1A6B3A;margin-bottom:24px">LumiSave</div>
            <h1 style="font-size:22px;margin:0 0 16px">{title}</h1>
            {body}
            <p style="margin-top:32px;color:#6b7280;font-size:12px">LumiSave · energy-saving lighting for Serbian households.
              This is a test shop: payments run in Stripe test mode.</p>
          </div>
        </body></html>
        """;

    private static string Button(string url, string label)
        => $"""<p style="margin-top:24px"><a href="{E(url)}" style="background:#1A6B3A;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none">{label}</a></p>""";

    private static string Rsd(decimal amount) => amount.ToString("N2", Money) + " RSD";

    private static string E(string? text) => WebUtility.HtmlEncode(text ?? string.Empty);
}
