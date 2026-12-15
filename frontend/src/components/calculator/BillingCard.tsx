import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Zap } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/Select';
import { calculatorApi, type ConsumptionZone, type TariffType } from '@/api/calculator';
import { useCalculatorStore } from '@/stores/calculatorStore';
import { cn, formatNumber } from '@/lib/utils';

const ZONE_STYLES: Record<ConsumptionZone, string> = {
  Green: 'bg-emerald-500 border-emerald-600',
  Blue: 'bg-blue-500 border-blue-600',
  Red: 'bg-red-500 border-red-600',
};

/** Current EPS price list, editable by the admin (FR-18); cached for the session. */
export function useTariff() {
  return useQuery({ queryKey: ['calculator', 'tariff'], queryFn: calculatorApi.getTariff, staleTime: 10 * 60 * 1000 });
}

/** Parses an optional number field: empty means "not given". */
const optionalNumber = (raw: string) => (raw.trim() === '' ? null : Number(raw));

/** Billing data shared by both calculators: meter type, approved power, bill consumption and zone. */
export function BillingCard() {
  const { t } = useTranslation('calculator');
  const { billing, setBilling } = useCalculatorStore();
  const { data: tariff } = useTariff();
  const dual = billing.tariffType === 'Dual';

  const zoneRange = (zone: ConsumptionZone) => {
    if (!tariff) return '';
    if (zone === 'Green') return t('billing.zoneRangeGreen', { limit: formatNumber(tariff.greenZoneLimitKwh) });
    if (zone === 'Blue') return t('billing.zoneRangeBlue', { limit: formatNumber(tariff.blueZoneLimitKwh) });
    return t('billing.zoneRangeRed', { limit: formatNumber(tariff.blueZoneLimitKwh) });
  };

  const zones: ConsumptionZone[] = ['Green', 'Blue', 'Red'];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-accent" /> {t('billing.title')}
        </CardTitle>
        <CardDescription>{t('billing.description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div>
          <label htmlFor="tariff-type" className="text-sm font-semibold text-text-muted mb-1 block">
            {t('billing.tariffType')}
          </label>
          <Select
            id="tariff-type"
            options={(['Dual', 'Single', 'Custom'] as TariffType[]).map((v) => ({ value: v, label: t(`billing.tariff.${v}`) }))}
            value={billing.tariffType}
            onChange={(v) => setBilling({ tariffType: v as TariffType })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="approved-power" className="text-sm font-semibold text-text-muted mb-1 block">
              {t('billing.approvedPower')}
            </label>
            <Input
              id="approved-power"
              type="number"
              step="0.1"
              min={1}
              max={100}
              value={billing.approvedPowerKw}
              onChange={(e) => setBilling({ approvedPowerKw: Number(e.target.value) })}
            />
            <p className="text-xs text-text-muted mt-1">{t('billing.approvedPowerHint')}</p>
          </div>

          {billing.tariffType === 'Custom' && (
            <div>
              <label htmlFor="custom-price" className="text-sm font-semibold text-text-muted mb-1 block">
                {t('billing.customPrice')}
              </label>
              <Input
                id="custom-price"
                type="number"
                step="0.01"
                min={0}
                value={billing.customPricePerKwh ?? ''}
                onChange={(e) => setBilling({ customPricePerKwh: optionalNumber(e.target.value) })}
              />
              <p className="text-xs text-text-muted mt-1">{t('billing.customHint')}</p>
            </div>
          )}
        </div>

        {billing.tariffType !== 'Custom' && (
          <>
            <fieldset>
              <legend className="text-sm font-semibold text-text-muted mb-1">{t('billing.household')}</legend>
              <p className="text-xs text-text-muted mb-2">{t('billing.householdHint')}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="kwh-high" className="text-xs text-text-secondary mb-1 block">
                    {dual ? t('billing.householdHigh') : t('billing.householdSingle')}
                  </label>
                  <Input
                    id="kwh-high"
                    type="number"
                    min={0}
                    value={billing.householdMonthlyKwhHigh ?? ''}
                    onChange={(e) => setBilling({ householdMonthlyKwhHigh: optionalNumber(e.target.value) })}
                  />
                </div>
                {dual && (
                  <div>
                    <label htmlFor="kwh-low" className="text-xs text-text-secondary mb-1 block">
                      {t('billing.householdLow')}
                    </label>
                    <Input
                      id="kwh-low"
                      type="number"
                      min={0}
                      value={billing.householdMonthlyKwhLow ?? ''}
                      onChange={(e) => setBilling({ householdMonthlyKwhLow: optionalNumber(e.target.value) })}
                    />
                  </div>
                )}
              </div>
            </fieldset>

            <div>
              <span className="text-sm font-semibold text-text-muted mb-2 block">{t('billing.zone')}</span>
              <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={t('billing.zone')}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!billing.consumptionZone}
                  onClick={() => setBilling({ consumptionZone: null })}
                  className={cn(
                    'py-2 px-1 rounded-xl text-[11px] font-bold transition-all border',
                    !billing.consumptionZone
                      ? 'bg-primary text-white border-primary shadow-sm'
                      : 'bg-surface-subtle text-text-muted border-surface-border hover:border-text-muted',
                  )}
                >
                  <div className="uppercase">{t('billing.zoneAuto')}</div>
                  <div className="opacity-80 font-medium">{t('billing.zoneAutoHint')}</div>
                </button>
                {zones.map((z) => (
                  <button
                    key={z}
                    type="button"
                    role="radio"
                    aria-checked={billing.consumptionZone === z}
                    onClick={() => setBilling({ consumptionZone: z })}
                    className={cn(
                      'py-2 px-1 rounded-xl text-[11px] font-bold transition-all border',
                      billing.consumptionZone === z
                        ? `${ZONE_STYLES[z]} text-white shadow-sm`
                        : 'bg-surface-subtle text-text-muted border-surface-border hover:border-text-muted',
                    )}
                  >
                    <div className="uppercase">{t(`billing.zones.${z}`)}</div>
                    <div className="opacity-80 font-medium">{zoneRange(z)}</div>
                  </button>
                ))}
              </div>
            </div>

            {tariff && (
              <div className="p-3 bg-surface-subtle rounded-xl border border-surface-border text-sm">
                <div className="text-[11px] font-bold text-text-muted uppercase tracking-wider border-b border-surface-border pb-2 mb-2">
                  {t('billing.priceList')}
                </div>
                <table className="w-full">
                  <thead>
                    <tr className="text-xs text-text-muted">
                      <th className="text-left font-medium" />
                      {dual ? (
                        <>
                          <th className="text-right font-medium">{t('billing.rateHigh')}</th>
                          <th className="text-right font-medium">{t('billing.rateLow')}</th>
                        </>
                      ) : (
                        <th className="text-right font-medium">{t('billing.rateSingle')}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {zones.map((z) => {
                      const rates = tariff[z.toLowerCase() as 'green' | 'blue' | 'red'];
                      return (
                        <tr key={z} className={cn(billing.consumptionZone === z && 'font-bold')}>
                          <td className="py-0.5 text-text-secondary">{t(`billing.zones.${z}`)}</td>
                          {dual ? (
                            <>
                              <td className="text-right text-primary">{formatNumber(rates.highRate, 2)}</td>
                              <td className="text-right text-blue-500">{formatNumber(rates.lowRate, 2)}</td>
                            </>
                          ) : (
                            <td className="text-right text-primary">{formatNumber(rates.singleRate, 2)}</td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <p className="text-xs text-text-muted mt-2">
                  {t('billing.fixedCharges', {
                    perKw: formatNumber(tariff.fixedChargePerKw, 2),
                    fee: formatNumber(tariff.meteringPointFeeRsd, 2),
                  })}
                </p>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
