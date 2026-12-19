using LumiSave.Application.Calculation;

namespace LumiSave.Tests.Calculation;

/// <summary>Reports group orders by the day in Belgrade, not by the UTC day.</summary>
public class ShopTimeTests
{
    [Fact]
    public void Late_evening_utc_order_counts_for_the_next_belgrade_day_in_winter()
        => Assert.Equal(new DateOnly(2026, 12, 20), ShopTime.ToLocalDate(new DateTime(2026, 12, 19, 23, 30, 0, DateTimeKind.Utc)));

    [Fact]
    public void Summer_time_is_two_hours_ahead()
        => Assert.Equal(new DateOnly(2026, 7, 2), ShopTime.ToLocalDate(new DateTime(2026, 7, 1, 22, 15, 0, DateTimeKind.Utc)));

    [Fact]
    public void Local_day_starts_at_23_utc_in_winter()
        => Assert.Equal(new DateTime(2026, 12, 19, 23, 0, 0, DateTimeKind.Utc), ShopTime.StartOfDayUtc(new DateOnly(2026, 12, 20)));
}
