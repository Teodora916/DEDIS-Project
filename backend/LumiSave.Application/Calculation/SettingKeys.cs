namespace LumiSave.Application.Calculation;

/// <summary>Keys of the parameters stored in the SystemSettings table (editable by the admin, FR-18).</summary>
public static class SettingKeys
{
    public const string Co2FactorKgPerKwh = "Co2FactorKgPerKwh";

    public const string GreenZoneLimitKwh = "Eps.GreenZoneLimitKwh";
    public const string BlueZoneLimitKwh = "Eps.BlueZoneLimitKwh";

    public const string GreenHighRate = "Eps.Green.HighRate";
    public const string GreenLowRate = "Eps.Green.LowRate";
    public const string GreenSingleRate = "Eps.Green.SingleRate";
    public const string BlueHighRate = "Eps.Blue.HighRate";
    public const string BlueLowRate = "Eps.Blue.LowRate";
    public const string BlueSingleRate = "Eps.Blue.SingleRate";
    public const string RedHighRate = "Eps.Red.HighRate";
    public const string RedLowRate = "Eps.Red.LowRate";
    public const string RedSingleRate = "Eps.Red.SingleRate";

    public const string FixedChargePerKw = "Eps.FixedChargePerKw";
    public const string MeteringPointFeeRsd = "Eps.MeteringPointFeeRsd";

    public const string ShippingCostRsd = "Shop.ShippingCostRsd";
    public const string FreeShippingThresholdRsd = "Shop.FreeShippingThresholdRsd";
    public const string VatRate = "Shop.VatRate";

    public const decimal DefaultCo2FactorKgPerKwh = 0.417m;
}
