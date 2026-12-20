using LumiSave.Application.Calculation;

namespace LumiSave.Tests.Calculation;

/// <summary>Report periods: every period of the range appears, clipped to it, so empty days or weeks show as zero.</summary>
public class SalesPeriodsTests
{
    private static DateOnly D(int month, int day, int year = 2026) => new(year, month, day);

    [Theory]
    [InlineData(1, SalesGrouping.Day)]
    [InlineData(31, SalesGrouping.Day)]
    [InlineData(32, SalesGrouping.Week)]
    [InlineData(120, SalesGrouping.Week)]
    [InlineData(121, SalesGrouping.Month)]
    [InlineData(365, SalesGrouping.Month)]
    public void Auto_grouping_follows_the_length_of_the_range(int days, SalesGrouping expected)
        => Assert.Equal(expected, SalesPeriods.Auto(D(1, 1), D(1, 1).AddDays(days - 1)));

    [Fact]
    public void Weeks_start_on_monday()
    {
        // 20 Dec 2026 is a Sunday, 14 Dec the Monday of that week
        Assert.Equal(D(12, 14), SalesPeriods.StartOf(D(12, 20), SalesGrouping.Week));
        Assert.Equal(D(12, 21), SalesPeriods.StartOf(D(12, 21), SalesGrouping.Week));
    }

    [Fact]
    public void Days_cover_the_range_one_by_one()
    {
        var periods = SalesPeriods.Split(D(12, 14), D(12, 20), SalesGrouping.Day);
        Assert.Equal(7, periods.Count);
        Assert.All(periods, p => Assert.Equal(p.Start, p.End));
        Assert.Equal(D(12, 20), periods[^1].Start);
    }

    [Fact]
    public void First_and_last_weeks_are_clipped_to_the_range()
    {
        // Wed 2 Dec to Wed 23 Dec: 2-6, 7-13, 14-20, 21-23
        var periods = SalesPeriods.Split(D(12, 2), D(12, 23), SalesGrouping.Week);
        Assert.Equal([(D(12, 2), D(12, 6)), (D(12, 7), D(12, 13)), (D(12, 14), D(12, 20)), (D(12, 21), D(12, 23))], periods);
    }

    [Fact]
    public void Months_cross_the_new_year()
    {
        var periods = SalesPeriods.Split(D(11, 15, 2025), D(2, 10), SalesGrouping.Month);
        Assert.Equal(4, periods.Count);
        Assert.Equal((D(11, 15, 2025), D(11, 30, 2025)), periods[0]);
        Assert.Equal((D(2, 1), D(2, 10)), periods[^1]);
    }
}
