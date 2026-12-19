using LumiSave.Application.DTOs.Admin;
using LumiSave.Application.Mappings;
using LumiSave.Domain.Entities;
using LumiSave.Domain.Exceptions;
using LumiSave.Domain.Helpers;
using LumiSave.Domain.Interfaces;

namespace LumiSave.Application.Services;

/// <summary>Category management for the admin (FR-14). Only an empty category can be deleted.</summary>
public interface IAdminCategoryService
{
    Task<IReadOnlyList<AdminCategoryDto>> GetAllAsync(CancellationToken ct = default);
    Task<AdminCategoryDto> CreateAsync(SaveCategoryDto dto, CancellationToken ct = default);
    Task<AdminCategoryDto> UpdateAsync(Guid id, SaveCategoryDto dto, CancellationToken ct = default);
    Task DeleteAsync(Guid id, CancellationToken ct = default);
}

public class AdminCategoryService : IAdminCategoryService
{
    private readonly ICategoryRepository _categories;

    public AdminCategoryService(ICategoryRepository categories) => _categories = categories;

    public async Task<IReadOnlyList<AdminCategoryDto>> GetAllAsync(CancellationToken ct = default)
        => (await _categories.GetAllWithCountsAsync(ct))
            .Select(r => r.Category.ToAdminDto(r.ProductCount, r.ActiveProductCount))
            .ToList();

    public async Task<AdminCategoryDto> CreateAsync(SaveCategoryDto dto, CancellationToken ct = default)
    {
        var category = new Category { IsActive = true };
        dto.Apply(category);
        category.Slug = await FreeSlugAsync(category.Name, null, ct);

        await _categories.AddAsync(category, ct);
        return category.ToAdminDto(0, 0);
    }

    public async Task<AdminCategoryDto> UpdateAsync(Guid id, SaveCategoryDto dto, CancellationToken ct = default)
    {
        var category = await _categories.GetByIdAsync(id, ct) ?? throw new NotFoundException("Category", id);
        if (category.Name != dto.Name.Trim())
            category.Slug = await FreeSlugAsync(dto.Name, id, ct);
        dto.Apply(category);

        await _categories.UpdateAsync(category, ct);
        return (await GetAllAsync(ct)).First(c => c.Id == id);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct = default)
    {
        if (!await _categories.ExistsAsync(id, ct)) throw new NotFoundException("Category", id);
        if (await _categories.HasProductsAsync(id, ct))
            throw new ConflictException("The category still has products. Move them to another category first.");
        await _categories.DeleteAsync(id, ct);
    }

    /// <summary>The slug is the category's address in the shop filter, so two categories may not share a name.</summary>
    private async Task<string> FreeSlugAsync(string name, Guid? exceptId, CancellationToken ct)
    {
        var slug = SlugHelper.GenerateSlug(name);
        if (slug.Length == 0)
            throw new ValidationException(["The name must contain at least one letter or digit."]);
        if (await _categories.SlugExistsAsync(slug, exceptId, ct))
            throw new ConflictException($"A category named '{name.Trim()}' already exists.");
        return slug;
    }
}
