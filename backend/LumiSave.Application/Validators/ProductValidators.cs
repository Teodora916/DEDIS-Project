using FluentValidation;
using LumiSave.Application.DTOs.Products;
using LumiSave.Domain.Interfaces;

namespace LumiSave.Application.Validators;

public class ProductFilterValidator : AbstractValidator<ProductFilterDto>
{
    public ProductFilterValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, ProductFilterDto.MaxPageSize);
        RuleFor(x => x.Search).MaximumLength(100);
        RuleFor(x => x.MinPrice).GreaterThanOrEqualTo(0).When(x => x.MinPrice.HasValue);
        RuleFor(x => x.MaxPrice)
            .GreaterThanOrEqualTo(x => x.MinPrice ?? 0)
            .When(x => x.MaxPrice.HasValue)
            .WithMessage("MaxPrice must not be lower than MinPrice.");
        RuleFor(x => x.Sort)
            .Must(s => ProductSort.All.Contains(s))
            .When(x => !string.IsNullOrWhiteSpace(x.Sort))
            .WithMessage($"Sort must be one of: {string.Join(", ", ProductSort.All)}.");
    }
}
