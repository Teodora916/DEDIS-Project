namespace LumiSave.Application.Calculation;

/// <summary>How a sales report groups its days.</summary>
public enum SalesGrouping { Day, Week, Month }

/// <summary>Splits a date range into report periods: days, ISO weeks (Monday first) or calendar months.</summary>
public static class SalesPeriods
{
    public const int MaxDays = 731;

    /// <summary>Days up to a month, weeks up to about four months, months beyond that.</summary>
    public static SalesGrouping Auto(DateOnly from, DateOnly to)
        => (to.DayNumber - from.DayNumber + 1) switch
        {
            <= 31 => SalesGrouping.Day,
            <= 120 => SalesGrouping.Week,
            _ => SalesGrouping.Month
        };

    /// <summary>The first day of the period that contains the date.</summary>
    public static DateOnly StartOf(DateOnly date, SalesGrouping grouping) => grouping switch
    {
        SalesGrouping.Week => date.AddDays(-(((int)date.DayOfWeek + 6) % 7)),
        SalesGrouping.Month => new DateOnly(date.Year, date.Month, 1),
        _ => date
    };

    /// <summary>Every period that touches [from, to], oldest first, each clipped to the range.</summary>
    public static IReadOnlyList<(DateOnly Start, DateOnly End)> Split(DateOnly from, DateOnly to, SalesGrouping grouping)
    {
        var periods = new List<(DateOnly, DateOnly)>();
        for (var start = StartOf(from, grouping); start <= to; start = Next(start, grouping))
        {
            var end = Next(start, grouping).AddDays(-1);
            periods.Add((start < from ? from : start, end > to ? to : end));
        }
        return periods;
    }

    private static DateOnly Next(DateOnly start, SalesGrouping grouping) => grouping switch
    {
        SalesGrouping.Week => start.AddDays(7),
        SalesGrouping.Month => start.AddMonths(1),
        _ => start.AddDays(1)
    };
}
