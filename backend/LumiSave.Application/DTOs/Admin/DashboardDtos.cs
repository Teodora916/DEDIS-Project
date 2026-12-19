namespace LumiSave.Application.DTOs.Admin;

public class AdminDashboardDto
{
    public const int Days = 30;

    /// <summary>Revenue of the last 30 days (paid orders minus refunds), VAT included.</summary>
    public decimal Revenue { get; set; }
    public int PaidOrders { get; set; }
    public decimal AverageOrderValue { get; set; }
    /// <summary>Paid or in processing, waiting to be shipped.</summary>
    public int OrdersToShip { get; set; }
    public int PendingPayments { get; set; }
    public int Customers { get; set; }
    /// <summary>One entry per day for the last 30 days (Belgrade time), oldest first, zero days included.</summary>
    public List<DailyRevenueDto> RevenueByDay { get; set; } = [];
    public List<AdminOrderRowDto> RecentOrders { get; set; } = [];
    public List<LowStockProductDto> LowStock { get; set; } = [];
}

public class DailyRevenueDto
{
    /// <summary>yyyy-MM-dd</summary>
    public string Date { get; set; } = string.Empty;
    public decimal Revenue { get; set; }
    public int Orders { get; set; }
}

public class AdminOrderRowDto
{
    public Guid Id { get; set; }
    public string Number { get; set; } = string.Empty;
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerEmail { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int ItemCount { get; set; }
    public decimal TotalAmount { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class LowStockProductDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Sku { get; set; } = string.Empty;
    public int StockQuantity { get; set; }
    public int LowStockThreshold { get; set; }
}
