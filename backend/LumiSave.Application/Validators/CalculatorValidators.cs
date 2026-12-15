using FluentValidation;
using LumiSave.Application.Calculation;
using LumiSave.Application.DTOs.Calculator;

namespace LumiSave.Application.Validators;

// ─── LED calculator ───

public class LedCalculatorInputValidator : AbstractValidator<LedCalculatorInputDto>
{
    // NFR-01 is measured with up to 50 items per calculation
    public const int MaxGroups = 50;

    public LedCalculatorInputValidator()
    {
        RuleFor(x => x.LightingGroups)
            .NotEmpty().WithMessage("At least one lighting group is required.")
            .Must(g => g.Count <= MaxGroups).WithMessage($"At most {MaxGroups} lighting groups are allowed.");

        RuleFor(x => x).SetValidator(new BillingValidator<LedCalculatorInputDto>(
            x => x.TariffType, x => x.ApprovedPowerKw, x => x.CustomPricePerKwh, x => x.ConsumptionZone));

        RuleFor(x => x.HouseholdMonthlyKwhHigh).InclusiveBetween(0m, 20000m).When(x => x.HouseholdMonthlyKwhHigh.HasValue);
        RuleFor(x => x.HouseholdMonthlyKwhLow).InclusiveBetween(0m, 20000m).When(x => x.HouseholdMonthlyKwhLow.HasValue);

        RuleForEach(x => x.LightingGroups).ChildRules(g =>
        {
            g.RuleFor(x => x.RoomName).MaximumLength(100);
            g.RuleFor(x => x.BulbType)
                .Must(t => LedSavingsCalculator.BulbTypes.Contains(t))
                .WithMessage($"BulbType must be one of: {string.Join(", ", LedSavingsCalculator.BulbTypes)}.");
            g.RuleFor(x => x.WattageOld).InclusiveBetween(1, 1000);
            g.RuleFor(x => x.BulbCount).InclusiveBetween(1, 1000);
            g.RuleFor(x => x.LedPricePerBulb).InclusiveBetween(0m, 1_000_000m).When(x => x.LedPricePerBulb.HasValue);
        });

        // Hours depend on the tariff: one value, or a day and a night value that fit in 24 h
        RuleForEach(x => x.LightingGroups).ChildRules(g =>
        {
            g.RuleFor(x => x.DailyUsageHours).InclusiveBetween(0.1m, 24m);
        }).When(x => x.TariffType != TariffTypes.Dual);

        RuleForEach(x => x.LightingGroups).ChildRules(g =>
        {
            g.RuleFor(x => x.DailyUsageHoursHighTariff).InclusiveBetween(0m, 24m);
            g.RuleFor(x => x.DailyUsageHoursLowTariff).InclusiveBetween(0m, 24m);
            g.RuleFor(x => x.DailyUsageHoursHighTariff + x.DailyUsageHoursLowTariff)
                .InclusiveBetween(0.1m, 24m)
                .WithName("DailyUsageHours")
                .WithMessage("Day and night hours together must be between 0.1 and 24.");
        }).When(x => x.TariffType == TariffTypes.Dual);
    }
}

/// <summary>Billing fields shared by both calculators.</summary>
public class BillingValidator<T> : AbstractValidator<T>
{
    public BillingValidator(
        Func<T, string> tariffType,
        Func<T, decimal> approvedPowerKw,
        Func<T, decimal?> customPrice,
        Func<T, string?> zone)
    {
        RuleFor(x => tariffType(x))
            .Must(t => TariffTypes.All.Contains(t))
            .WithName("TariffType")
            .WithMessage($"TariffType must be one of: {string.Join(", ", TariffTypes.All)}.");

        RuleFor(x => approvedPowerKw(x))
            .InclusiveBetween(1m, 100m)
            .WithName("ApprovedPowerKw");

        RuleFor(x => customPrice(x))
            .NotNull().WithMessage("A custom price per kWh is required for the custom tariff.")
            .GreaterThan(0m)
            .WithName("CustomPricePerKwh")
            .When(x => tariffType(x) == TariffTypes.Custom);

        RuleFor(x => zone(x))
            .Must(z => z == null || EpsZones.All.Contains(z))
            .WithName("ConsumptionZone")
            .WithMessage($"ConsumptionZone must be empty or one of: {string.Join(", ", EpsZones.All)}.");
    }
}

// ─── Smart-home calculator ───

public class SmartHomeCalculatorInputValidator : AbstractValidator<SmartHomeCalculatorInputDto>
{
    public SmartHomeCalculatorInputValidator()
    {
        RuleFor(x => x).SetValidator(new BillingValidator<SmartHomeCalculatorInputDto>(
            x => x.TariffType, x => x.ApprovedPowerKw, x => x.CustomPricePerKwh, x => x.ConsumptionZone));

        RuleFor(x => x.HouseholdMonthlyKwhHigh).InclusiveBetween(0m, 20000m).When(x => x.HouseholdMonthlyKwhHigh.HasValue);
        RuleFor(x => x.HouseholdMonthlyKwhLow).InclusiveBetween(0m, 20000m).When(x => x.HouseholdMonthlyKwhLow.HasValue);

        RuleFor(x => x)
            .Must(x => x.Standby is { Devices.Count: > 0 } || x.Thermostat != null || x.LightingAutomation is { AutomationTypes.Count: > 0 })
            .WithName("Modules")
            .WithMessage("Fill in at least one module: standby devices, thermostat or lighting automation.");

        When(x => x.Standby != null, () =>
        {
            RuleFor(x => x.Standby!.Devices)
                .Must(d => d.Count <= LedCalculatorInputValidator.MaxGroups)
                .WithMessage($"At most {LedCalculatorInputValidator.MaxGroups} devices are allowed.");
            RuleForEach(x => x.Standby!.Devices).ChildRules(d =>
            {
                d.RuleFor(x => x.DeviceType)
                    .Must(t => t == SmartHomeSavingsCalculator.Other || SmartHomeSavingsCalculator.StandbyProfiles.ContainsKey(t))
                    .WithMessage("Unknown device type.");
                d.RuleFor(x => x.CustomStandbyWatts).NotNull()
                    .When(x => x.DeviceType == SmartHomeSavingsCalculator.Other)
                    .WithMessage("Enter the standby power of the device.");
                d.RuleFor(x => x.CustomStandbyWatts).InclusiveBetween(0m, 200m).When(x => x.CustomStandbyWatts.HasValue);
                d.RuleFor(x => x.CustomName).MaximumLength(100);
                d.RuleFor(x => x.Quantity).InclusiveBetween(1, 50);
            });
        });

        When(x => x.SmartPlug != null, () =>
        {
            RuleFor(x => x.SmartPlug!.SmartPlugCount).InclusiveBetween(0, 100);
            RuleFor(x => x.SmartPlug!.SmartPlugPriceRsd).InclusiveBetween(0m, 100_000m);
        });

        When(x => x.Thermostat != null, () =>
        {
            RuleFor(x => x.Thermostat!.HeatingType).Must(t => SmartHomeSavingsCalculator.HeatingTypes.Contains(t))
                .WithMessage($"HeatingType must be one of: {string.Join(", ", SmartHomeSavingsCalculator.HeatingTypes)}.");
            RuleFor(x => x.Thermostat!.CurrentThermostatType).Must(t => SmartHomeSavingsCalculator.ThermostatTypes.Contains(t))
                .WithMessage($"CurrentThermostatType must be one of: {string.Join(", ", SmartHomeSavingsCalculator.ThermostatTypes)}.");
            RuleFor(x => x.Thermostat!.MonthlyHeatingCostRsd).InclusiveBetween(0m, 1_000_000m);
            RuleFor(x => x.Thermostat!.ZoneCount).InclusiveBetween(1, 20);
            RuleFor(x => x.Thermostat!.SmartThermostatPriceRsd).InclusiveBetween(0m, 1_000_000m);
        });

        When(x => x.LightingAutomation != null, () =>
        {
            RuleFor(x => x.LightingAutomation!.MonthlyLightingKwh).InclusiveBetween(0m, 5000m);
            RuleFor(x => x.LightingAutomation!.EquipmentCostRsd).InclusiveBetween(0m, 1_000_000m);
            RuleForEach(x => x.LightingAutomation!.AutomationTypes)
                .Must(t => SmartHomeSavingsCalculator.AutomationSavings.ContainsKey(t))
                .WithMessage("Unknown automation type.");
        });
    }
}
