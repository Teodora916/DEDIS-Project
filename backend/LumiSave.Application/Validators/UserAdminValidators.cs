using FluentValidation;
using LumiSave.Application.DTOs.Admin;
using LumiSave.Domain.Enums;

namespace LumiSave.Application.Validators;

public class AdminUserQueryValidator : AbstractValidator<AdminUserQueryDto>
{
    public AdminUserQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, AdminUserQueryDto.MaxPageSize);
        RuleFor(x => x.Search).MaximumLength(100);
        RuleFor(x => x.Role)
            .Must(r => Roles.All.Contains(r)).When(x => !string.IsNullOrWhiteSpace(x.Role))
            .WithMessage($"Role must be one of: {string.Join(", ", Roles.All)}.");
        RuleFor(x => x.Status)
            .Must(s => AdminUserQueryDto.Statuses.Contains(s)).When(x => !string.IsNullOrWhiteSpace(x.Status))
            .WithMessage($"Status must be one of: {string.Join(", ", AdminUserQueryDto.Statuses)}.");
    }
}

public class SetUserRoleValidator : AbstractValidator<SetUserRoleDto>
{
    public SetUserRoleValidator()
    {
        RuleFor(x => x.Role)
            .Must(r => Roles.All.Contains(r))
            .WithMessage($"Role must be one of: {string.Join(", ", Roles.All)}.");
    }
}
