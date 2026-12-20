namespace LumiSave.Application.DTOs.Admin;

/// <summary>Query string of GET /api/admin/reports/sales. Dates are days in Belgrade time.</summary>
public class SalesReportQueryDto
{
    /// <summary>Default: 29 days before To (30 days in all).</summary>
    public DateOnly? From { get; set; }
    /// <summary>Default: today.</summary>
    public DateOnly? To { get; set; }
    /// <summary>day, week or month; default chosen from the length of the range.</summary>
    public string? GroupBy { get; set; }
}

/// <summary>Sales in a date range. Money includes VAT; revenue is what was paid minus refunds.</summary>
public class SalesReportDto
{
    /// <summary>yyyy-MM-dd</summary>
    public string From { get; set; } = string.Empty;
    /// <summary>yyyy-MM-dd</summary>
    public string To { get; set; } = string.Empty;
    /// <summary>day, week or month</summary>
    public string GroupBy { get; set; } = string.Empty;

    public decimal Revenue { get; set; }
    public decimal GrossRevenue { get; set; }
    public decimal Refunded { get; set; }
    /// <summary>Paid orders, refunded ones included.</summary>
    public int Orders { get; set; }
    public decimal AverageOrderValue { get; set; }
    /// <summary>Units in orders that were not refunded in full.</summary>
    public int UnitsSold { get; set; }

    /// <summary>Every period of the range, oldest first, empty ones included.</summary>
    public List<SalesPeriodDto> Periods { get; set; } = [];
    /// <summary>
    /// Best-selling products by revenue (orders not refunded in full; a partial refund is not split by product).
    /// </summary>
    public List<TopProductDto> TopProducts { get; set; } = [];
    /// <summary>Product revenue per category, highest first; shares add up to 100.</summary>
    public List<CategorySalesDto> Categories { get; set; } = [];
}

public class SalesPeriodDto
{
    /// <summary>yyyy-MM-dd, first day of the period inside the range</summary>
    public string Start { get; set; } = string.Empty;
    /// <summary>yyyy-MM-dd, last day of the period inside the range</summary>
    public string End { get; set; } = string.Empty;
    public decimal Revenue { get; set; }
    public int Orders { get; set; }
}

public class TopProductDto
{
    public Guid ProductId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Sku { get; set; } = string.Empty;
    public int UnitsSold { get; set; }
    public decimal Revenue { get; set; }
}

public class CategorySalesDto
{
    public string Name { get; set; } = string.Empty;
    public int UnitsSold { get; set; }
    public decimal Revenue { get; set; }
    /// <summary>Percent of product revenue, one decimal.</summary>
    public decimal Share { get; set; }
}
