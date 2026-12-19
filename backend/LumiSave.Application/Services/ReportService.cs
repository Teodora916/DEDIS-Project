using LumiSave.Application.Calculation;
using LumiSave.Application.DTOs.Admin;
using LumiSave.Application.Mappings;
using LumiSave.Domain.Enums;
using LumiSave.Domain.Interfaces;

namespace LumiSave.Application.Services;

/// <summary>Numbers for the admin dashboard and sales reports. Revenue includes VAT and excludes refunds.</summary>
public interface IReportService
{
    Task<AdminDashboardDto> GetDashboardAsync(CancellationToken ct = default);
}

public class ReportService : IReportService
{
    private const int RecentOrders = 6;
    private const int LowStockRows = 6;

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
}
