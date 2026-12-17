using FluentValidation;
using LumiSave.Application.DTOs.Cart;

namespace LumiSave.Application.Validators;

public static class CartLimits
{
    public const int MaxQuantity = 100;
    public const int MaxLines = 50;
}

public class AddCartItemValidator : AbstractValidator<AddCartItemDto>
{
    public AddCartItemValidator()
    {
        RuleFor(x => x.ProductId).NotEmpty();
        RuleFor(x => x.Quantity).InclusiveBetween(1, CartLimits.MaxQuantity);
    }
}

public class UpdateCartItemValidator : AbstractValidator<UpdateCartItemDto>
{
    public UpdateCartItemValidator()
    {
        RuleFor(x => x.Quantity).InclusiveBetween(1, CartLimits.MaxQuantity);
    }
}

public class MergeCartValidator : AbstractValidator<MergeCartDto>
{
    public MergeCartValidator()
    {
        RuleFor(x => x.Items).NotNull().Must(i => i.Count <= CartLimits.MaxLines)
            .WithMessage($"A cart can have at most {CartLimits.MaxLines} lines.");
        RuleForEach(x => x.Items).SetValidator(new AddCartItemValidator());
    }
}
