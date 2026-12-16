import { apiClient } from './client';
import type { ProductListDto } from './products';

// ─── Shared ───

export type TariffType = 'Dual' | 'Single' | 'Custom';
export type ConsumptionZone = 'Green' | 'Blue' | 'Red';

/** Billing fields both calculators send: the EPS model of the household. */
export interface BillingInputDto {
  tariffType: TariffType;
  customPricePerKwh?: number | null;
  approvedPowerKw: number;
  /** Price all consumption at one zone; null fills the zones by consumption. */
  consumptionZone?: ConsumptionZone | null;
  /** Monthly higher-rate kWh from the bill (all kWh for a single tariff). */
  householdMonthlyKwhHigh?: number | null;
  /** Monthly lower-rate (night) kWh from the bill. */
  householdMonthlyKwhLow?: number | null;
}

export interface YearlyProjectionDto {
  year: number;
  cumulativeSavingsRsd: number;
  cumulativeCostWithout: number;
  cumulativeCostWith: number;
}

export interface BillComparisonDto {
  monthlyKwhBefore: number;
  monthlyKwhAfter: number;
  monthlyBillBeforeRsd: number;
  monthlyBillAfterRsd: number;
  zoneBefore: ConsumptionZone;
  zoneAfter: ConsumptionZone;
}

export interface CalculatorSessionSummaryDto {
  id: string;
  type: 'Led' | 'SmartHome';
  createdAt: string;
  totalAnnualSavingsRsd: number;
  totalInvestmentRsd: number;
  paybackMonths: number;
  co2ReductionKg: number;
  smartHomeScore: number | null;
}

export interface ZoneRatesDto {
  highRate: number;
  lowRate: number;
  singleRate: number;
}

export interface TariffInfoDto {
  greenZoneLimitKwh: number;
  blueZoneLimitKwh: number;
  green: ZoneRatesDto;
  blue: ZoneRatesDto;
  red: ZoneRatesDto;
  fixedChargePerKw: number;
  meteringPointFeeRsd: number;
  co2FactorKgPerKwh: number;
}

/** A reopened saved calculation: the stored input and the stored result (FR-06). */
export interface SavedCalculationDto<TInput, TResult> {
  input: TInput;
  result: TResult;
}

/** The backend returns 999 months when an investment never pays back. */
export const NO_PAYBACK = 999;

// ─── LED ───

export const BULB_TYPES = ['Incandescent', 'CFL', 'Halogen', 'T8Fluorescent', 'MR16', 'PAR'] as const;
export type BulbType = (typeof BULB_TYPES)[number];

export interface LightingGroupInputDto {
  roomName: string;
  bulbType: BulbType;
  wattageOld: number;
  bulbCount: number;
  dailyUsageHours: number;
  dailyUsageHoursHighTariff: number;
  dailyUsageHoursLowTariff: number;
  ledPricePerBulb?: number | null;
}

export interface LedCalculatorInputDto extends BillingInputDto {
  lightingGroups: LightingGroupInputDto[];
}

export interface LightingGroupResultDto {
  roomName: string;
  bulbType: BulbType;
  wattageOld: number;
  wattageLed: number;
  bulbCount: number;
  dailyUsageHours: number;
  currentAnnualKwh: number;
  ledAnnualKwh: number;
  annualSavingsKwh: number;
  annualSavingsRsd: number;
  investmentRsd: number;
  paybackMonths: number;
  wattageSavingPercent: number;
}

export interface LedCalculatorResultDto {
  groupResults: LightingGroupResultDto[];
  totalCurrentAnnualKwh: number;
  totalLedAnnualKwh: number;
  totalAnnualSavingsKwh: number;
  totalAnnualSavingsRsd: number;
  totalMonthlySavingsRsd: number;
  totalInvestmentRsd: number;
  paybackMonths: number;
  co2ReductionKgPerYear: number;
  savingsEfficiencyPercent: number;
  bill: BillComparisonDto;
  tenYearProjection: YearlyProjectionDto[];
  recommendedProducts: ProductListDto[];
  sessionId: string | null;
  savedAt: string | null;
}

// ─── Smart home ───

export const STANDBY_DEVICE_TYPES = [
  'Television', 'DesktopComputer', 'Monitor', 'CableBoxDVR', 'Microwave', 'CoffeeMaker', 'MobileCharger',
  'WifiRouter', 'HomeTheater', 'Printer', 'AirConditioner', 'WashingMachine', 'Dishwasher', 'SmartOven', 'Other',
] as const;
export type StandbyDeviceType = (typeof STANDBY_DEVICE_TYPES)[number];

export const AUTOMATION_TYPES = ['MotionSensor', 'Schedule', 'DaylightHarvesting', 'Geofencing', 'SceneControl'] as const;
export type AutomationType = (typeof AUTOMATION_TYPES)[number];

export const HEATING_TYPES = ['HeatPump', 'Gas', 'Electric', 'District'] as const;
export type HeatingType = (typeof HEATING_TYPES)[number];

export const THERMOSTAT_TYPES = ['Mechanical', 'Digital', 'Smart'] as const;
export type ThermostatType = (typeof THERMOSTAT_TYPES)[number];

export interface StandbyDeviceInputDto {
  deviceType: StandbyDeviceType;
  customName?: string | null;
  quantity: number;
  customStandbyWatts?: number | null;
}

export interface SmartHomeCalculatorInputDto extends BillingInputDto {
  hasLedLighting: boolean;
  standby?: { devices: StandbyDeviceInputDto[] } | null;
  smartPlug?: { deviceTypes: StandbyDeviceType[]; smartPlugCount: number; smartPlugPriceRsd: number } | null;
  thermostat?: {
    heatingType: HeatingType;
    currentThermostatType: ThermostatType;
    monthlyHeatingCostRsd: number;
    zoneCount: number;
    smartThermostatPriceRsd: number;
  } | null;
  lightingAutomation?: {
    monthlyLightingKwh: number;
    automationTypes: AutomationType[];
    equipmentCostRsd: number;
  } | null;
}

export type InsightCode = 'LED_DONE' | 'HIGH_STANDBY_COST' | 'THERMOSTAT_UPGRADE' | 'START_WITH_SMART_PLUGS';

export interface SmartHomeCalculatorResultDto {
  smartHomeScore: number;
  scoreGrade: 'A' | 'B' | 'C' | 'D' | 'F';
  scoreInsights: { code: InsightCode; value: number | null }[];
  standbyResult: {
    deviceResults: {
      deviceType: StandbyDeviceType;
      customName: string | null;
      quantity: number;
      standbyWatts: number;
      totalAnnualKwh: number;
      totalAnnualCostRsd: number;
    }[];
    totalAnnualKwh: number;
    totalAnnualCostRsd: number;
  } | null;
  smartPlugResult: {
    eliminatedAnnualKwh: number;
    annualSavingsRsd: number;
    investmentRsd: number;
    paybackMonths: number;
  } | null;
  thermostatResult: {
    annualSavingsRsd: number;
    savingsPercent: number;
    investmentRsd: number;
    paybackMonths: number;
  } | null;
  lightingAutomationResult: {
    breakdowns: { automationType: AutomationType; savingsPercent: number }[];
    annualSavingsKwh: number;
    totalAnnualSavingsRsd: number;
    totalSavingsPercent: number;
    investmentRsd: number;
    paybackMonths: number;
  } | null;
  totalAnnualSavingsRsd: number;
  totalAnnualSavingsKwh: number;
  totalInvestmentRsd: number;
  paybackMonths: number;
  co2ReductionKgPerYear: number;
  bill: BillComparisonDto;
  tenYearProjection: YearlyProjectionDto[];
  recommendedProducts: ProductListDto[];
  sessionId: string | null;
  savedAt: string | null;
}

// ─── Endpoints ───

export const calculatorApi = {
  getTariff: () => apiClient.get<TariffInfoDto>('/api/calculator/tariff', { skipAuth: true }),

  calculateLed: (dto: LedCalculatorInputDto) =>
    apiClient.post<LedCalculatorResultDto>('/api/calculator/led', dto, { skipAuth: true }),
  saveLed: (dto: LedCalculatorInputDto) =>
    apiClient.post<LedCalculatorResultDto>('/api/calculator/sessions/led', dto),
  getLedSessions: () => apiClient.get<CalculatorSessionSummaryDto[]>('/api/calculator/sessions/led'),
  getLedSession: (id: string) =>
    apiClient.get<SavedCalculationDto<LedCalculatorInputDto, LedCalculatorResultDto>>(`/api/calculator/sessions/led/${id}`),
  deleteLedSession: (id: string) => apiClient.delete<void>(`/api/calculator/sessions/led/${id}`),

  calculateSmartHome: (dto: SmartHomeCalculatorInputDto) =>
    apiClient.post<SmartHomeCalculatorResultDto>('/api/calculator/smarthome', dto, { skipAuth: true }),
  saveSmartHome: (dto: SmartHomeCalculatorInputDto) =>
    apiClient.post<SmartHomeCalculatorResultDto>('/api/calculator/sessions/smarthome', dto),
  getSmartHomeSessions: () => apiClient.get<CalculatorSessionSummaryDto[]>('/api/calculator/sessions/smarthome'),
  getSmartHomeSession: (id: string) =>
    apiClient.get<SavedCalculationDto<SmartHomeCalculatorInputDto, SmartHomeCalculatorResultDto>>(
      `/api/calculator/sessions/smarthome/${id}`,
    ),
  deleteSmartHomeSession: (id: string) => apiClient.delete<void>(`/api/calculator/sessions/smarthome/${id}`),
};
