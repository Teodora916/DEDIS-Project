using LumiSave.Application.DTOs.Categories;
using LumiSave.Domain.Entities;

namespace LumiSave.Application.Mappings;

public static class CategoryMappings
{
    public static CategoryDto ToDto(this Category c, int productCount) => new()
    {
        Id = c.Id,
        Name = c.Name,
        Slug = c.Slug,
        Description = c.Description,
        ImageUrl = c.ImageUrl,
        SortOrder = c.SortOrder,
        ParentCategoryId = c.ParentCategoryId,
        ProductCount = productCount
    };
}
