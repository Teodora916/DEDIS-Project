import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  BillingInputDto,
  BulbType,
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
    }),
    {
      name: 'lumisave-calculator',
      // Inputs survive a reload; results are recalculated or reopened from saved sessions
      partialize: (s) => ({ billing: s.billing, lightingGroups: s.lightingGroups, smartHome: s.smartHome }),
    },
  ),
);
