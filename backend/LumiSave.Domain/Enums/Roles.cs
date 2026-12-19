namespace LumiSave.Domain.Enums;

/// <summary>Identity role names (seeded in DataSeeder). A user has exactly one of them.</summary>
public static class Roles
{
    public const string Admin = "ADMIN";
    public const string Customer = "CUSTOMER";

    public static readonly string[] All = [Admin, Customer];
}
