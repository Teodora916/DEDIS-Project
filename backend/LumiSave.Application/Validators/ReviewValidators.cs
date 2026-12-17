using FluentValidation;
using LumiSave.Application.DTOs.Reviews;

namespace LumiSave.Application.Validators;

public class CreateReviewValidator : AbstractValidator<CreateReviewDto>
{
    public CreateReviewValidator()
    {
        RuleFor(x => x.Rating).InclusiveBetween(1, 5);
        RuleFor(x => x.Title).MaximumLength(200);
        RuleFor(x => x.Comment).MaximumLength(2000);
    }
}

public class ReviewQueryValidator : AbstractValidator<ReviewQueryDto>
{
    public ReviewQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, ReviewQueryDto.MaxPageSize);
    }
}
