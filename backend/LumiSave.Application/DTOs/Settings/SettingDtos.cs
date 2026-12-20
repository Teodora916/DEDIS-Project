namespace LumiSave.Application.DTOs.Settings;

public class SystemSettingDto
{
    public Guid Id { get; set; }
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public string Type { get; set; } = "string";
    public string? Description { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

/// <summary>Body of PUT /api/admin/settings: new values by key. Keys that are left out keep their value.</summary>
public class UpdateSystemSettingsDto
{
    public Dictionary<string, string> Values { get; set; } = [];
}
