namespace LumiSave.Application.DTOs.Categories;

public class CategoryDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? ImageUrl { get; set; }
    public int SortOrder { get; set; }
    public Guid? ParentCategoryId { get; set; }
    /// <summary>Number of active products in the category.</summary>
    public int ProductCount { get; set; }
}
