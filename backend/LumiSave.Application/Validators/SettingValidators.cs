using FluentValidation;
using LumiSave.Application.DTOs.Settings;

namespace LumiSave.Application.Validators;

public class UpdateSystemSettingsValidator : AbstractValidator<UpdateSystemSettingsDto>
{
    public UpdateSystemSettingsValidator()
    {
        RuleFor(x => x.Values).NotEmpty().Must(v => v.Count <= 50).WithMessage("At most 50 values at once.");
        RuleForEach(x => x.Values).Must(p => p.Value is { Length: <= 30 }).WithMessage("A value must be at most 30 characters.");
    }
}
