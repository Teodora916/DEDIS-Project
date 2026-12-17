namespace LumiSave.Application.DTOs.Cart;

/// <summary>The cart with amounts calculated on the server, so the cart and checkout always agree.</summary>
public class CartDto
{
    public List<CartItemDto> Items { get; set; } = [];
    public int ItemCount { get; set; }
    public decimal SubTotal { get; set; }
    public decimal ShippingCost { get; set; }
    public decimal Total { get; set; }
    /// <summary>VAT contained in the total (prices include VAT).</summary>
    public decimal VatIncluded { get; set; }
    public decimal FreeShippingThreshold { get; set; }
    /// <summary>False when a line asks for more than is in stock; checkout is then refused.</summary>
    public bool CanCheckout { get; set; }
}

public class CartItemDto
{
    public Guid ProductId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Sku { get; set; }
    public string? ImageUrl { get; set; }
    public decimal Price { get; set; }
    public int Quantity { get; set; }
    public decimal LineTotal { get; set; }
    public int StockQuantity { get; set; }
    public bool IsAvailable { get; set; }
}

public class AddCartItemDto
{
    public Guid ProductId { get; set; }
    public int Quantity { get; set; } = 1;
}

public class UpdateCartItemDto
{
    public int Quantity { get; set; }
}

/// <summary>The guest cart kept in the browser, sent once after login.</summary>
public class MergeCartDto
{
    public List<AddCartItemDto> Items { get; set; } = [];
}
