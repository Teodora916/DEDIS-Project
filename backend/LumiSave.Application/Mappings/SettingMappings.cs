using LumiSave.Application.DTOs.Settings;
using LumiSave.Domain.Entities;

namespace LumiSave.Application.Mappings;

public static class SettingMappings
{
    public static SystemSettingDto ToDto(this SystemSetting s) => new()
    {
        Id = s.Id,
        Key = s.Key,
        Value = s.Value,
        Type = s.Type,
        Description = s.Description,
        UpdatedAt = s.UpdatedAt
    };
}
