using LumiSave.Application.Calculation;
using LumiSave.Application.DTOs.Admin;
using LumiSave.Application.Mappings;
using LumiSave.Domain.Enums;
using LumiSave.Domain.Exceptions;
using LumiSave.Domain.Interfaces;

namespace LumiSave.Application.Services;

/// <summary>Numbers for the admin dashboard and sales reports. Revenue includes VAT and excludes refunds.</summary>
public interface IReportService
{
    Task<AdminDashboardDto> GetDashboardAsync(CancellationToken ct = default);

    /// <summary>Revenue per period, best-selling products and categories (FR-17). Days follow Belgrade time.</summary>
    Task<SalesReportDto> GetSalesReportAsync(SalesReportQueryDto query, CancellationToken ct = default);
}

public class ReportService : IReportService
{
    private const int RecentOrders = 6;
    private const int LowStockRows = 6;
    private const int DefaultReportDays = 30;
    private const int TopProductRows = 10;

    private readonly IReportRepository _reports;
    private readonly TimeProvider _clock;

    public ReportService(IReportRepository reports, TimeProvider clock)
    {
        _reports = reports;
        _clock = clock;
    }

    public async Task<AdminDashboardDto> GetDashboardAsync(CancellationToken ct = default)
    {
        var today = ShopTime.Today(_clock.GetUtcNow().UtcDateTime);
        var firstDay = today.AddDays(1 - AdminDashboardDto.Days);
        var points = await _reports.GetRevenuePointsAsync(
            ShopTime.StartOfDayUtc(firstDay), ShopTime.StartOfDayUtc(today.AddDays(1)), ct);

        var byDay = points.GroupBy(p => ShopTime.ToLocalDate(p.CreatedAtUtc)).ToDictionary(g => g.Key);
        var revenueByDay = Enumerable.Range(0, AdminDashboardDto.Days)
            .Select(i => firstDay.AddDays(i))
            .Select(d => byDay.TryGetValue(d, out var g)
                ? new DailyRevenueDto { Date = d.ToString("yyyy-MM-dd"), Revenue = g.Sum(p => p.Revenue), Orders = g.Count() }
                : new DailyRevenueDto { Date = d.ToString("yyyy-MM-dd") })
            .ToList();

        var statuses = await _reports.CountOrdersByStatusAsync(ct);
        var revenue = points.Sum(p => p.Revenue);

        return new AdminDashboardDto
        {
            Revenue = revenue,
            PaidOrders = points.Count,
            AverageOrderValue = points.Count == 0 ? 0 : Math.Round(revenue / points.Count, 2),
            OrdersToShip = statuses.GetValueOrDefault(OrderStatus.Paid) + statuses.GetValueOrDefault(OrderStatus.Processing),
            PendingPayments = statuses.GetValueOrDefault(OrderStatus.Pending),
            Customers = await _reports.CountCustomersAsync(ct),
            RevenueByDay = revenueByDay,
            RecentOrders = (await _reports.GetRecentOrdersAsync(RecentOrders, ct)).Select(o => o.ToAdminRowDto()).ToList(),
            LowStock = (await _reports.GetLowStockProductsAsync(LowStockRows, ct)).Select(p => p.ToLowStockDto()).ToList()
        };
    }

    public async Task<SalesReportDto> GetSalesReportAsync(SalesReportQueryDto query, CancellationToken ct = default)
    {
        var to = query.To ?? ShopTime.Today(_clock.GetUtcNow().UtcDateTime);
        var from = query.From ?? to.AddDays(1 - DefaultReportDays);
        if (from > to)
            throw new ValidationException(["From must not be after To."]);
        if (to.DayNumber - from.DayNumber >= SalesPeriods.MaxDays)
            throw new ValidationException([$"A report covers at most {SalesPeriods.MaxDays} days."]);
        var grouping = Enum.TryParse<SalesGrouping>(query.GroupBy, true, out var g) ? g : SalesPeriods.Auto(from, to);

        var fromUtc = ShopTime.StartOfDayUtc(from);
        var toUtc = ShopTime.StartOfDayUtc(to.AddDays(1));
        var points = await _reports.GetRevenuePointsAsync(fromUtc, toUtc, ct);
        var items = await _reports.GetSoldItemsAsync(fromUtc, toUtc, ct);

        var byPeriod = points
            .GroupBy(p => SalesPeriods.StartOf(ShopTime.ToLocalDate(p.CreatedAtUtc), grouping))
            .ToDictionary(x => x.Key);
        var periods = SalesPeriods.Split(from, to, grouping)
            .Select(p =>
            {
                var found = byPeriod.TryGetValue(SalesPeriods.StartOf(p.Start, grouping), out var group);
                return new SalesPeriodDto
                {
                    Start = p.Start.ToString("yyyy-MM-dd"),
                    End = p.End.ToString("yyyy-MM-dd"),
                    Revenue = found ? group!.Sum(x => x.Revenue) : 0m,
                    Orders = found ? group!.Count() : 0
                };
            })
            .ToList();

        var productRevenue = items.Sum(i => i.Revenue);
        var revenue = points.Sum(p => p.Revenue);
        var refunded = points.Sum(p => p.Refunded);

        return new SalesReportDto
        {
            From = from.ToString("yyyy-MM-dd"),
            To = to.ToString("yyyy-MM-dd"),
            GroupBy = grouping.ToString().ToLowerInvariant(),
            Revenue = revenue,
            GrossRevenue = revenue + refunded,
            Refunded = refunded,
            Orders = points.Count,
            AverageOrderValue = points.Count == 0 ? 0 : Math.Round(revenue / points.Count, 2),
            UnitsSold = items.Sum(i => i.Quantity),
            Periods = periods,
            TopProducts = items
                .GroupBy(i => i.ProductId)
                .Select(x => new TopProductDto
                {
                    ProductId = x.Key,
                    Name = x.First().ProductName,
                    Sku = x.First().Sku,
                    UnitsSold = x.Sum(i => i.Quantity),
                    Revenue = x.Sum(i => i.Revenue)
                })
                .OrderByDescending(p => p.Revenue).ThenByDescending(p => p.UnitsSold).ThenBy(p => p.Name)
                .Take(TopProductRows)
                .ToList(),
            Categories = items
                .GroupBy(i => i.CategoryName)
                .Select(x => new CategorySalesDto
                {
                    Name = x.Key,
                    UnitsSold = x.Sum(i => i.Quantity),
                    Revenue = x.Sum(i => i.Revenue),
                    Share = productRevenue == 0 ? 0 : Math.Round(x.Sum(i => i.Revenue) / productRevenue * 100, 1)
                })
                .OrderByDescending(c => c.Revenue).ThenBy(c => c.Name)
                .ToList()
        };
    }
}
