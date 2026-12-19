namespace LumiSave.Application.Calculation;

/// <summary>Dates in reports follow the shop's time zone (Belgrade), not UTC, so a late-evening order counts for that day.</summary>
public static class ShopTime
{
    public static readonly TimeZoneInfo Zone = FindZone();

    public static DateOnly ToLocalDate(DateTime utc)
        => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), Zone));

    public static DateOnly Today(DateTime utcNow) => ToLocalDate(utcNow);

    /// <summary>The UTC instant at which a local date starts.</summary>
    public static DateTime StartOfDayUtc(DateOnly date)
        => TimeZoneInfo.ConvertTimeToUtc(date.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified), Zone);

    private static TimeZoneInfo FindZone()
    {
        // IANA id works on Linux and on Windows with ICU; the Windows id is the fallback
        foreach (var id in new[] { "Europe/Belgrade", "Central Europe Standard Time" })
            if (TimeZoneInfo.TryFindSystemTimeZoneById(id, out var zone)) return zone;
        return TimeZoneInfo.Utc;
    }
}
