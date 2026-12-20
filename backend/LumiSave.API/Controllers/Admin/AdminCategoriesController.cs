using LumiSave.Application.DTOs.Admin;
using LumiSave.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LumiSave.API.Controllers.Admin;

/// <summary>Shop categories (FR-13).</summary>
[ApiController]
[Route("api/admin/categories")]
[Authorize(Policy = "AdminOnly")]
public class AdminCategoriesController : ControllerBase
{
    private readonly IAdminCategoryService _categories;

    public AdminCategoriesController(IAdminCategoryService categories) => _categories = categories;

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<AdminCategoryDto>>> GetAll(CancellationToken ct)
        => Ok(await _categories.GetAllAsync(ct));

    [HttpPost]
    public async Task<ActionResult<AdminCategoryDto>> Create(SaveCategoryDto dto, CancellationToken ct)
        => StatusCode(StatusCodes.Status201Created, await _categories.CreateAsync(dto, ct));

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<AdminCategoryDto>> Update(Guid id, SaveCategoryDto dto, CancellationToken ct)
        => Ok(await _categories.UpdateAsync(id, dto, ct));

    /// <summary>Deletes an empty category; one that still has products gives 409.</summary>
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await _categories.DeleteAsync(id, ct);
        return NoContent();
    }
}
