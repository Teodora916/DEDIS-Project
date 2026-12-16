using LumiSave.Application.DTOs.Common;
using LumiSave.Application.DTOs.Products;
using LumiSave.Application.Services;
using Microsoft.AspNetCore.Mvc;

namespace LumiSave.API.Controllers;

/// <summary>Public product catalogue (FR-08): search, filters, sorting and paging.</summary>
[ApiController]
[Route("api/products")]
public class ProductsController : ControllerBase
{
    private readonly IProductService _products;

    public ProductsController(IProductService products) => _products = products;

    [HttpGet]
    public async Task<ActionResult<PagedResultDto<ProductListDto>>> GetAll([FromQuery] ProductFilterDto filter, CancellationToken ct)
        => Ok(await _products.GetPagedAsync(filter, ct));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ProductDetailDto>> GetById(Guid id, CancellationToken ct)
        => Ok(await _products.GetByIdAsync(id, ct));

    [HttpGet("slug/{slug}")]
    public async Task<ActionResult<ProductDetailDto>> GetBySlug(string slug, CancellationToken ct)
        => Ok(await _products.GetBySlugAsync(slug, ct));
}
