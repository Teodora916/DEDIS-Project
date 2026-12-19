using FluentValidation;
using LumiSave.Application.DTOs.Admin;
using LumiSave.Application.Interfaces;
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

public class RefundOrderValidator : AbstractValidator<RefundOrderDto>
{
    public RefundOrderValidator()
    {
        RuleFor(x => x.Amount).GreaterThan(0).When(x => x.Amount.HasValue)
            .Must(a => a == Math.Round(a!.Value, 2)).When(x => x.Amount.HasValue)
            .WithMessage("The amount can have at most two decimals.");
        RuleFor(x => x.Reason)
            .Must(r => RefundReasons.All.Contains(r))
            .WithMessage($"Reason must be one of: {string.Join(", ", RefundReasons.All)}.");
    }
}

public class AdminPaymentQueryValidator : AbstractValidator<AdminPaymentQueryDto>
{
    public AdminPaymentQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, AdminPaymentQueryDto.MaxPageSize);
        RuleFor(x => x.Search).MaximumLength(100);
        RuleFor(x => x.State)
            .Must(s => Enum.TryParse<PaymentState>(s, true, out var v) && Enum.IsDefined(v))
            .When(x => !string.IsNullOrWhiteSpace(x.State))
            .WithMessage($"State must be one of: {string.Join(", ", Enum.GetNames<PaymentState>())}.");
        RuleFor(x => x.To).GreaterThanOrEqualTo(x => x.From).When(x => x.From.HasValue && x.To.HasValue)
            .WithMessage("To must not be before From.");
    }
}
