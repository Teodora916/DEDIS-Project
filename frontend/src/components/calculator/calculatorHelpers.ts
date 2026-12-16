import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  calculatorApi,
  NO_PAYBACK,
  type BillingInputDto,
  type LedCalculatorInputDto,
  type SmartHomeCalculatorInputDto,
} from '@/api/calculator';
import type { LightingGroup, SmartHomeForm } from '@/stores/calculatorStore';

/** Current EPS price list, editable by the admin (FR-18); cached for the session. */
export function useTariff() {
  return useQuery({ queryKey: ['calculator', 'tariff'], queryFn: calculatorApi.getTariff, staleTime: 10 * 60 * 1000 });
}

/** "14 months" or "Does not pay back" for the 999 sentinel. */
export function usePaybackLabel() {
  const { t } = useTranslation('calculator');
  return (months: number) => (months >= NO_PAYBACK ? t('results.noPayback') : t('results.months', { count: months }));
}

/** Builds the LED request from the form state. */
export function toLedInput(
  billing: BillingInputDto,
  groups: LightingGroup[],
  roomFallback: (n: number) => string,
): LedCalculatorInputDto {
  return {
    ...billing,
    lightingGroups: groups.map((g, i) => ({
      roomName: g.roomName.trim() || roomFallback(i + 1),
      bulbType: g.bulbType,
      wattageOld: g.wattageOld,
      bulbCount: g.bulbCount,
      dailyUsageHours: g.dailyUsageHours,
      dailyUsageHoursHighTariff: g.dailyUsageHoursHighTariff,
      dailyUsageHoursLowTariff: g.dailyUsageHoursLowTariff,
      ledPricePerBulb: g.ledPricePerBulb,
    })),
  };
}

/** Builds the smart-home request from the form state. */
export function toSmartHomeInput(billing: BillingInputDto, form: SmartHomeForm): SmartHomeCalculatorInputDto {
  return { ...billing, ...form };
}

/** Grade for a 0–100 score, same thresholds as the API. */
export function gradeOf(score: number): string {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 60) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}
