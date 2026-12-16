import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  BillingInputDto,
  BulbType,
  LedCalculatorInputDto,
  LedCalculatorResultDto,
  SmartHomeCalculatorInputDto,
  SmartHomeCalculatorResultDto,
} from '@/api/calculator';

export interface LightingGroup {
  id: string;
  roomName: string;
  bulbType: BulbType;
  wattageOld: number;
  bulbCount: number;
  dailyUsageHours: number;
  dailyUsageHoursHighTariff: number;
  dailyUsageHoursLowTariff: number;
  ledPricePerBulb: number | null;
}

/** Smart-home form state without the billing part, which both calculators share. */
export type SmartHomeForm = Omit<SmartHomeCalculatorInputDto, keyof BillingInputDto>;

interface CalculatorState {
  /** One household, one bill: both calculators use the same billing data. */
  billing: BillingInputDto;
  setBilling: (patch: Partial<BillingInputDto>) => void;

  lightingGroups: LightingGroup[];
  addLightingGroup: () => void;
  updateLightingGroup: (id: string, patch: Partial<LightingGroup>) => void;
  removeLightingGroup: (id: string) => void;
  ledResult: LedCalculatorResultDto | null;
  setLedResult: (result: LedCalculatorResultDto | null) => void;

  smartHome: SmartHomeForm;
  setSmartHome: (patch: Partial<SmartHomeForm>) => void;
  smartHomeResult: SmartHomeCalculatorResultDto | null;
  setSmartHomeResult: (result: SmartHomeCalculatorResultDto | null) => void;

  /** Reopen a saved calculation (FR-06): fill the form from the stored input and show the stored result. */
  loadLedSession: (input: LedCalculatorInputDto, result: LedCalculatorResultDto) => void;
  loadSmartHomeSession: (input: SmartHomeCalculatorInputDto, result: SmartHomeCalculatorResultDto) => void;
}

export const DEFAULT_BILLING: BillingInputDto = {
  tariffType: 'Dual',
  customPricePerKwh: 12.5,
  approvedPowerKw: 6.9,
  consumptionZone: null,
  householdMonthlyKwhHigh: null,
  householdMonthlyKwhLow: null,
};

const DEFAULT_SMART_HOME: SmartHomeForm = {
  hasLedLighting: false,
  standby: { devices: [] },
  smartPlug: null,
  thermostat: null,
  lightingAutomation: null,
};

const newGroup = (): LightingGroup => ({
  id: crypto.randomUUID(),
  roomName: '',
  bulbType: 'Incandescent',
  wattageOld: 60,
  bulbCount: 1,
  dailyUsageHours: 4,
  dailyUsageHoursHighTariff: 3,
  dailyUsageHoursLowTariff: 1,
  ledPricePerBulb: null,
});

/** Splits a request into the shared billing part and the calculator-specific rest. */
function splitBilling<T extends BillingInputDto>(input: T) {
  const {
    tariffType,
    customPricePerKwh,
    approvedPowerKw,
    consumptionZone,
    householdMonthlyKwhHigh,
    householdMonthlyKwhLow,
    ...rest
  } = input;
  const billing: BillingInputDto = {
    tariffType,
    customPricePerKwh: customPricePerKwh ?? DEFAULT_BILLING.customPricePerKwh,
    approvedPowerKw,
    consumptionZone: consumptionZone ?? null,
    householdMonthlyKwhHigh: householdMonthlyKwhHigh ?? null,
    householdMonthlyKwhLow: householdMonthlyKwhLow ?? null,
  };
  return { billing, rest };
}

export const useCalculatorStore = create<CalculatorState>()(
  persist(
    (set) => ({
      billing: DEFAULT_BILLING,
      setBilling: (patch) => set((s) => ({ billing: { ...s.billing, ...patch } })),

      lightingGroups: [newGroup()],
      addLightingGroup: () => set((s) => ({ lightingGroups: [...s.lightingGroups, newGroup()] })),
      updateLightingGroup: (id, patch) =>
        set((s) => ({ lightingGroups: s.lightingGroups.map((g) => (g.id === id ? { ...g, ...patch } : g)) })),
      removeLightingGroup: (id) => set((s) => ({ lightingGroups: s.lightingGroups.filter((g) => g.id !== id) })),
      ledResult: null,
      setLedResult: (ledResult) => set({ ledResult }),

      smartHome: DEFAULT_SMART_HOME,
      setSmartHome: (patch) => set((s) => ({ smartHome: { ...s.smartHome, ...patch } })),
      smartHomeResult: null,
      setSmartHomeResult: (smartHomeResult) => set({ smartHomeResult }),

      loadLedSession: (input, ledResult) => {
        const { billing, rest } = splitBilling(input);
        set({
          billing,
          lightingGroups: rest.lightingGroups.map((g) => ({
            ...g,
            id: crypto.randomUUID(),
            ledPricePerBulb: g.ledPricePerBulb ?? null,
          })),
          ledResult,
        });
      },
      loadSmartHomeSession: (input, smartHomeResult) => {
        const { billing, rest } = splitBilling(input);
        set({
          billing,
          smartHome: {
            hasLedLighting: rest.hasLedLighting,
            standby: rest.standby ?? { devices: [] },
            smartPlug: rest.smartPlug ?? null,
            thermostat: rest.thermostat ?? null,
            lightingAutomation: rest.lightingAutomation ?? null,
          },
          smartHomeResult,
        });
      },
    }),
    {
      name: 'lumisave-calculator',
      // Inputs survive a reload; results are recalculated or reopened from saved sessions
      partialize: (s) => ({ billing: s.billing, lightingGroups: s.lightingGroups, smartHome: s.smartHome }),
    },
  ),
);
