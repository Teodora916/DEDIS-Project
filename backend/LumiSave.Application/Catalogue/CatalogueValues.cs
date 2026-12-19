using LumiSave.Application.Calculation;

namespace LumiSave.Application.Catalogue;

/// <summary>
/// Values of the product fields the calculators match on (FR-02, FR-03). The admin product form may only use these,
/// otherwise a product would never be recommended.
/// </summary>
public static class CatalogueValues
{
    /// <summary>Old bulb a LED product replaces (LED calculator recommendations).</summary>
    public static IReadOnlyList<string> BulbTypes => LedSavingsCalculator.BulbTypes;

    /// <summary>Smart-home device kinds (Smart Home calculator recommendations).</summary>
    public static readonly string[] SmartHomeCategories =
        ["SmartPlug", "SmartSwitch", "SmartBulb", "Thermostat", "Sensor", "Hub", "EnergyMonitor"];

    public static readonly string[] SmartProtocols = ["WiFi", "Zigbee", "Z-Wave", "Bluetooth", "Matter", "Thread"];
}
