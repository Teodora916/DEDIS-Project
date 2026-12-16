using LumiSave.Application.DTOs.Categories;
using LumiSave.Application.Mappings;
using LumiSave.Domain.Exceptions;
using LumiSave.Domain.Interfaces;

namespace LumiSave.Application.Services;

/// <summary>Public category list for the shop filters (FR-08).</summary>
public interface ICategoryService
{
    Task<IReadOnlyList<CategoryDto>> GetAllAsync(CancellationToken ct = default);
    Task<CategoryDto> GetBySlugAsync(string slug, CancellationToken ct = default);
}

public class CategoryService : ICategoryService
{
    private readonly ICategoryRepository _categories;

    public CategoryService(ICategoryRepository categories) => _categories = categories;

    public async Task<IReadOnlyList<CategoryDto>> GetAllAsync(CancellationToken ct = default)
        => (await _categories.GetActiveWithProductCountsAsync(ct))
            .Select(r => r.Category.ToDto(r.ProductCount))
            .ToList();

    public async Task<CategoryDto> GetBySlugAsync(string slug, CancellationToken ct = default)
    {
        var all = await _categories.GetActiveWithProductCountsAsync(ct);
        var match = all.FirstOrDefault(r => r.Category.Slug == slug);
        return match.Category?.ToDto(match.ProductCount)
            ?? throw new NotFoundException($"Category '{slug}' was not found.");
    }
}
