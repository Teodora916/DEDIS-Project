using LumiSave.Application.DTOs.Admin;
using LumiSave.Application.DTOs.Common;
using LumiSave.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LumiSave.API.Controllers.Admin;

/// <summary>Products and stock (FR-14). Hidden products are listed too.</summary>
[ApiController]
[Route("api/admin/products")]
[Authorize(Policy = "AdminOnly")]
public class AdminProductsController : ControllerBase
{
    private readonly IAdminProductService _products;

    public AdminProductsController(IAdminProductService products) => _products = products;

    [HttpGet]
    public async Task<ActionResult<PagedResultDto<AdminProductRowDto>>> GetPaged(
        [FromQuery] AdminProductQueryDto query, CancellationToken ct)
        => Ok(await _products.GetPagedAsync(query, ct));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<AdminProductDto>> Get(Guid id, CancellationToken ct)
        => Ok(await _products.GetAsync(id, ct));

    [HttpPost]
    public async Task<ActionResult<AdminProductDto>> Create(CreateProductDto dto, CancellationToken ct)
    {
        var created = await _products.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<AdminProductDto>> Update(Guid id, SaveProductDto dto, CancellationToken ct)
        => Ok(await _products.UpdateAsync(id, dto, ct));

    /// <summary>Hides the product from the shop (false) or shows it again (true).</summary>
    [HttpPatch("{id:guid}/active")]
    public async Task<ActionResult<AdminProductDto>> SetActive(Guid id, SetProductActiveDto dto, CancellationToken ct)
        => Ok(await _products.SetActiveAsync(id, dto.IsActive, ct));

    /// <summary>Adds received goods (positive change) or writes stock off (negative change).</summary>
    [HttpPatch("{id:guid}/stock")]
    public async Task<ActionResult<ProductStockDto>> AdjustStock(Guid id, AdjustStockDto dto, CancellationToken ct)
        => Ok(await _products.AdjustStockAsync(id, dto.Change, ct));
}
