using FluentValidation;
using LumiSave.Application.DTOs.Wishlist;

namespace LumiSave.Application.Validators;

public class AddWishlistItemValidator : AbstractValidator<AddWishlistItemDto>
{
    public AddWishlistItemValidator()
    {
        RuleFor(x => x.ProductId).NotEmpty();
    }
}
