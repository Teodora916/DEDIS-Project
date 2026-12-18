using FluentValidation;
using LumiSave.Application.DTOs.Orders;

namespace LumiSave.Application.Validators;

public class CheckoutValidator : AbstractValidator<CheckoutDto>
{
    public CheckoutValidator()
    {
        RuleFor(x => x.ShippingFirstName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.ShippingLastName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.ShippingAddress).NotEmpty().MaximumLength(200);
        RuleFor(x => x.ShippingCity).NotEmpty().MaximumLength(100);
        // Serbian postal codes have five digits
        RuleFor(x => x.ShippingPostalCode).NotEmpty().Matches(@"^\d{5}$");
        RuleFor(x => x.ShippingPhone).NotEmpty().Matches(@"^\+?[0-9 /-]{6,20}$");
        RuleFor(x => x.Notes).MaximumLength(500);
    }
}

public class OrderQueryValidator : AbstractValidator<OrderQueryDto>
{
    public OrderQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, OrderQueryDto.MaxPageSize);
    }
}
