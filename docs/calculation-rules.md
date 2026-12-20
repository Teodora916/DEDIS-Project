# Calculation rules

How the two calculators turn the user's input into savings. The formulas live in pure static classes in
`backend/LumiSave.Application/Calculation`, with no database access, so they are covered by unit tests in
`backend/LumiSave.Tests` (sample EPS bills for all three zones, single and dual tariff).

## EPS bill (`EpsBillCalculator`)

Every saving in RSD is the difference between two simulated monthly EPS bills: the household today and the
household after the upgrade. Because EPS uses a block tariff, the same kWh saved is worth more in a household
that reaches the blue or red zone.

**Monthly bill** = fixed charges + energy charge

* Fixed charges = approved power (kW) × fixed charge per kW + metering-point fee.
* Energy charge: the month's kWh fill the green zone first, then blue, then red.
  * Dual tariff: each zone's kWh are split between the day (higher) and night (lower) rate in the same
    ratio as the whole month.
  * Single tariff: one rate per zone.
  * Custom price: all kWh at the user's price, no zones.
  * Forced zone (option in the form): all kWh priced at that zone's rates.

The price list is stored in `SystemSettings` and can be changed by the admin (FR-18). Default values,
seeded by `DataSeeder` (EPS price list in force when the project was written):

| Setting | Default |
|---------|---------|
| `Eps.GreenZoneLimitKwh` / `Eps.BlueZoneLimitKwh` | 350 / 1200 kWh per month |
| Green zone: day / night / single (RSD/kWh) | 9.6136 / 2.4034 / 8.4119 |
| Blue zone: day / night / single | 14.4203 / 3.6051 / 12.6178 |
| Red zone: day / night / single | 28.8407 / 7.2102 / 25.2356 |
| `Eps.FixedChargePerKw` | 60.8947 RSD per kW |
| `Eps.MeteringPointFeeRsd` | 160.67 RSD |
| `Co2FactorKgPerKwh` | 0.417 kg CO₂ per kWh |

The admin edits these on `/admin/settings`. A new set is saved only if it keeps the tariff usable: the blue zone
limit is above the green one, every rate is above 0, a zone's night rate is not above its day rate, no zone is
cheaper than the previous one, and the CO₂ factor is between 0 and 2 kg/kWh (`SettingRules`, unit tested).

`GET /api/calculator/tariff` returns the price list in force; the client shows it next to the form.

## LED calculator (`LedSavingsCalculator`, FR-01)

* Annual kWh of a group = watts × bulbs × hours per day × 365 / 1000. With the dual tariff the user gives
  day and night hours separately.
* LED wattage: the closest listed wattage of the same bulb type; for a type without a table, 15 % of the old
  wattage.

  | Bulb type | Old W → LED W |
  |-----------|---------------|
  | Incandescent | 25→3, 40→5, 60→8, 75→11, 100→14, 150→20 |
  | CFL | 9→6, 11→7, 13→8, 15→9, 18→11, 23→14 |
  | Halogen | 20→3, 35→5, 50→7, 75→10, 100→14 |
  | T8 fluorescent | 18→9, 36→18, 58→28 |
  | MR16 | 20→3, 35→5, 50→7 |
  | PAR | 50→8, 75→12, 100→15 |

* LED price per bulb, if the user does not enter one: incandescent 690, CFL 790, halogen 590,
  T8 1290, MR16 590, PAR 890 RSD.
* Household consumption: if the user enters the kWh from the bill, the lighting is part of it, so the rest
  of the household = bill kWh − old lighting kWh. That rest stays the same before and after. Without the bill,
  only the lighting is billed.
* Annual saving = (bill before − bill after) × 12. CO₂ reduction = kWh saved × CO₂ factor.
* Recommendations: up to 6 active LED products of the matching type and wattage, saved with the
  reason code `LED_REPLACEMENT`.

## Smart-home calculator (`SmartHomeSavingsCalculator`, FR-02)

Each section is optional.

* **Standby**: each device type has an average standby power (W), for example TV 1.5, desktop computer 10,
  cable/IPTV box 22, Wi-Fi router 7.5, air conditioner 12. "Other" devices use the power the user enters.
  Standby kWh per year = W × quantity × 24 × 365 / 1000. The result shows what standby adds to the bill
  today. It is a cost, not a saving.
* **Smart plugs** remove 80 % of the standby of the devices they cover.
* **Lighting automation**: each automation saves the average of a range of the lighting energy
  (motion sensor 20–40 %, schedule 10–20 %, daylight 15–30 %, geofencing 10–25 %, scenes 5–15 %).
  The sum is capped at 60 % because automations overlap.
* Electricity saved by plugs and automation is priced through the EPS bill, then shared between the two
  sections in proportion to their kWh. Without the bill, 2/3 of the kWh are taken as day kWh.
* **Thermostat**: replacing a mechanical or digital thermostat with a smart one saves a share of the heating
  bill. Mechanical: heat pump 22 %, gas 20 %, electric 25 %, district 15 %. Digital: 18 / 17 / 20 / 12 %.
  A smart thermostat already in place means no saving and no investment.
* **Smart Home Score** (0–100, grades A ≥ 90, B ≥ 75, C ≥ 60, D ≥ 40, F): points for LED lighting (20),
  share of standby device types covered by plugs (up to 20), thermostat (mechanical 5, digital 15, smart 25)
  and automations (4 each, up to 20), scaled from 85 to 100.
* Insights: `LED_DONE`, `HIGH_STANDBY_COST` (standby above 2,000 RSD a year), `THERMOSTAT_UPGRADE`,
  `START_WITH_SMART_PLUGS` (score below 40). The client translates them.
* Recommendations: up to 8 products, with reason codes `SMART_PLUG`, `HUB` (more than 3 plugs),
  `THERMOSTAT`, `MOTION_SENSOR` and `STARTER`.

## Shared formulas (`SavingsMath`)

* Payback (months) = ⌈investment / (annual saving / 12)⌉. If nothing is saved, the API returns 999 and the
  client shows "does not pay back".
* 10-year projection: cumulative cost without the upgrade (today's bill × years) and with it (the investment
  in year 0 plus the lower bill).
* Amounts are rounded to 2 decimals when the result is built; intermediate values keep full precision.

## Shop totals

`Application/Calculation/OrderTotals.cs`, used by the cart, the checkout and the Stripe session.

| Setting | Default | Meaning |
|---------|---------|---------|
| `Shop.ShippingCostRsd` | 490 | Delivery price |
| `Shop.FreeShippingThresholdRsd` | 5,000 | Delivery is free when the products cost at least this much |
| `Shop.VatRate` | 0.20 | VAT rate; catalogue prices already include it |

* `SubTotal` = Σ unit price × quantity (prices from the catalogue at the moment of calculation).
* `ShippingCost` = 0 if the cart is empty or `SubTotal ≥ threshold`, otherwise the delivery price.
* `Total` = `SubTotal + ShippingCost`. VAT is not added: the VAT contained in the total is
  `Total × rate / (1 + rate)`, rounded to 2 decimals, and is shown as "includes VAT".
* Stripe receives the same amounts in para (RSD × 100), and the webhook accepts a payment only when the
  collected amount equals the order total.

Example: 2 × 590 + 1 × 690 = 1,870 RSD, below 5,000, so delivery is 490 RSD; total 2,360 RSD, of which
VAT 2,360 × 0.2 / 1.2 = 393.33 RSD.
