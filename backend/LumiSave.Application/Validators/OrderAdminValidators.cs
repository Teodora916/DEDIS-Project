using FluentValidation;
using LumiSave.Application.DTOs.Admin;
using LumiSave.Domain.Enums;

namespace LumiSave.Application.Validators;

public class AdminOrderQueryValidator : AbstractValidator<AdminOrderQueryDto>
{
    public AdminOrderQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, AdminOrderQueryDto.MaxPageSize);
        RuleFor(x => x.Search).MaximumLength(100);
        RuleFor(x => x.Status)
            .Must(s => Enum.TryParse<OrderStatus>(s, true, out var v) && Enum.IsDefined(v))
            .When(x => !string.IsNullOrWhiteSpace(x.Status))
            .WithMessage($"Status must be one of: {string.Join(", ", Enum.GetNames<OrderStatus>())}.");
        RuleFor(x => x.To)
            .GreaterThanOrEqualTo(x => x.From)
            .When(x => x.From.HasValue && x.To.HasValue)
            .WithMessage("To must not be before From.");
    }
}

public class UpdateOrderStatusValidator : AbstractValidator<UpdateOrderStatusDto>
{
    public UpdateOrderStatusValidator()
    {
        RuleFor(x => x.Status).NotEmpty().MaximumLength(20);
    }
}
