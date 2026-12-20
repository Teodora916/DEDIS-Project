import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Info, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { adminApi, type SystemSettingDto } from '@/api/admin';
import { getLocale } from '@/i18n/config';
import { cn } from '@/lib/utils';

/** Keys of the SystemSettings table (backend SettingKeys). */
const K = {
  co2: 'Co2FactorKgPerKwh',
  greenLimit: 'Eps.GreenZoneLimitKwh',
  blueLimit: 'Eps.BlueZoneLimitKwh',
  fixedPerKw: 'Eps.FixedChargePerKw',
  meteringFee: 'Eps.MeteringPointFeeRsd',
  shipping: 'Shop.ShippingCostRsd',
  freeFrom: 'Shop.FreeShippingThresholdRsd',
  vat: 'Shop.VatRate',
} as const;

const ZONES = ['green', 'blue', 'red'] as const;
type Zone = (typeof ZONES)[number];
const RATES = ['High', 'Low', 'Single'] as const;
type Rate = (typeof RATES)[number];
const rateKey = (zone: Zone, rate: Rate) => `Eps.${zone[0].toUpperCase()}${zone.slice(1)}.${rate}Rate`;

const ZONE_DOT: Record<Zone, string> = { green: 'bg-green-600', blue: 'bg-blue-600', red: 'bg-red-600' };

type ErrorKey = 'number' | 'negative' | 'positive' | 'blueLimit' | 'nightAboveDay' | 'zoneOrder' | 'co2' | 'vat';

/** "8,41" and "8.41" are both accepted, as on the server. */
const parse = (raw: string) => (/^\s*\d+([.,]\d+)?\s*$/.test(raw) ? Number(raw.trim().replace(',', '.')) : Number.NaN);

/** VAT is stored as a fraction (0.2) and edited as a percent (20). */
const toForm = (key: string, value: string) => (key === K.vat ? String(Math.round(Number(value) * 100 * 1000) / 1000) : value);
const toStored = (key: string, value: string) => {
  const n = parse(value);
  return key === K.vat ? String(Math.round((n / 100) * 100000) / 100000) : String(n);
};

/** Same rules as SettingRules on the server, with translated messages next to the field that breaks them. */
function validate(form: Record<string, string>): Record<string, ErrorKey> {
  const errors: Record<string, ErrorKey> = {};
  const n: Record<string, number> = {};
  for (const [key, raw] of Object.entries(form)) {
    const value = parse(raw);
    if (Number.isNaN(value)) errors[key] = raw.trim().startsWith('-') ? 'negative' : 'number';
    n[key] = value;
  }
  const set = (key: string, error: ErrorKey) => {
    if (!errors[key]) errors[key] = error;
  };
  if (n[K.greenLimit] <= 0) set(K.greenLimit, 'positive');
  if (n[K.blueLimit] <= n[K.greenLimit]) set(K.blueLimit, 'blueLimit');
  ZONES.forEach((zone, i) => {
    for (const rate of RATES) {
      const key = rateKey(zone, rate);
      if (n[key] <= 0) set(key, 'positive');
      if (i > 0 && n[key] < n[rateKey(ZONES[i - 1], rate)]) set(key, 'zoneOrder');
    }
    if (n[rateKey(zone, 'Low')] > n[rateKey(zone, 'High')]) set(rateKey(zone, 'Low'), 'nightAboveDay');
  });
  if (n[K.co2] <= 0 || n[K.co2] > 2) set(K.co2, 'co2');
  if (n[K.vat] >= 100) set(K.vat, 'vat');
  return errors;
}

/** Calculation and shop parameters (FR-18): EPS block tariff, CO2 factor, delivery and VAT. */
export function AdminSettingsPage() {
  const { t } = useTranslation('admin');
  const settings = useQuery({ queryKey: ['admin', 'settings'], queryFn: adminApi.settings });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-display font-bold text-text-primary">{t('settings.title')}</h1>
        <p className="text-text-muted mt-1">{t('settings.subtitle')}</p>
      </div>
      {settings.data ? (
        // A new key after a save starts the form again from the saved values
        <SettingsForm key={settings.dataUpdatedAt} settings={settings.data} />
      ) : (
        <div className="h-96 rounded-2xl bg-surface-subtle animate-pulse" />
      )}
    </div>
  );
}

function SettingsForm({ settings }: { settings: SystemSettingDto[] }) {
  const { t } = useTranslation('admin');
  const queryClient = useQueryClient();
  const saved = Object.fromEntries(settings.map((s) => [s.key, toForm(s.key, s.value)]));
  const [form, setForm] = useState<Record<string, string>>(saved);
  const [submitted, setSubmitted] = useState(false);

  const errors = validate(form);
  const changed = Object.keys(form).filter((key) => form[key].trim() !== saved[key]);
  const lastChange = settings.reduce<string | null>((max, s) => (s.updatedAt && (!max || s.updatedAt > max) ? s.updatedAt : max), null);

  const save = useMutation({
    mutationFn: () => adminApi.updateSettings(Object.fromEntries(changed.map((key) => [key, toStored(key, form[key])]))),
    onSuccess: (result) => {
      queryClient.setQueryData(['admin', 'settings'], result);
      void queryClient.invalidateQueries({ queryKey: ['calculator', 'tariff'] });
      // Top, so the toast does not cover the save bar at the bottom
      toast.success(t('settings.saved', { count: changed.length }), { position: 'top-center' });
    },
  });

  const field = (key: string, label: string, unit: string, className?: string) => {
    const error = (submitted || form[key].trim() !== saved[key]) && errors[key];
    const description = settings.find((s) => s.key === key)?.description;
    return (
      <div className={className}>
        <label htmlFor={key} className="block text-sm font-medium text-text-primary mb-1.5">
          {label}
        </label>
        <NumberInput id={key} value={form[key]} unit={unit} invalid={!!error} title={description ?? undefined} onChange={(v) => setForm({ ...form, [key]: v })} />
        {error && (
          <p id={`${key}-help`} className="text-xs mt-1 text-red-600">
            {t(`settings.errors.${error}`)}
          </p>
        )}
      </div>
    );
  };

  return (
    <form
      className="flex flex-col gap-6 pb-24"
      onSubmit={(e) => {
        e.preventDefault();
        setSubmitted(true);
        if (Object.keys(errors).length === 0 && changed.length > 0) save.mutate();
      }}
    >
      <p className="flex items-start gap-2 text-sm text-text-secondary rounded-xl bg-surface-subtle p-3">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          {t('settings.applies')}
          {lastChange && (
            <>
              {' '}
              {t('settings.lastChange', {
                date: new Intl.DateTimeFormat(getLocale(), { dateStyle: 'long', timeStyle: 'short' }).format(new Date(lastChange)),
              })}
            </>
          )}
        </span>
      </p>

      <Card>
        <CardContent className="p-6">
          <h2 className="text-lg font-bold text-text-primary">{t('settings.tariff.title')}</h2>
          <p className="text-sm text-text-muted mb-5">{t('settings.tariff.note')}</p>

          <h3 className="font-semibold text-text-primary mb-3">{t('settings.tariff.limits')}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
            {field(K.greenLimit, t('settings.tariff.greenLimit'), t('settings.units.kwhMonth'))}
            {field(K.blueLimit, t('settings.tariff.blueLimit'), t('settings.units.kwhMonth'))}
          </div>

          <h3 className="font-semibold text-text-primary mt-6 mb-3">{t('settings.tariff.rates')}</h3>
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-sm min-w-[36rem]">
              <thead>
                <tr className="text-left text-text-muted">
                  <th scope="col" className="font-medium px-2 pb-2">{t('settings.tariff.zone')}</th>
                  {RATES.map((r) => (
                    <th key={r} scope="col" className="font-medium px-2 pb-2">
                      {t(`settings.tariff.rate${r}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ZONES.map((zone) => (
                  <tr key={zone} className="align-top">
                    <th scope="row" className="px-2 py-2 font-medium text-text-primary text-left whitespace-nowrap">
                      <span className={cn('inline-block w-2.5 h-2.5 rounded-full mr-2', ZONE_DOT[zone])} aria-hidden="true" />
                      {t(`settings.tariff.zones.${zone}`)}
                    </th>
                    {RATES.map((rate) => {
                      const key = rateKey(zone, rate);
                      const error = (submitted || form[key].trim() !== saved[key]) && errors[key];
                      return (
                        <td key={rate} className="px-2 py-2">
                          <NumberInput
                            id={key}
                            value={form[key]}
                            unit={t('settings.units.rsdKwh')}
                            invalid={!!error}
                            label={`${t(`settings.tariff.zones.${zone}`)}, ${t(`settings.tariff.rate${rate}`)}`}
                            onChange={(v) => setForm({ ...form, [key]: v })}
                          />
                          {error && (
                            <p id={`${key}-help`} className="text-xs mt-1 text-red-600">
                              {t(`settings.errors.${error}`)}
                            </p>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className="font-semibold text-text-primary mt-6 mb-3">{t('settings.tariff.fixed')}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
            {field(K.fixedPerKw, t('settings.tariff.fixedPerKw'), t('settings.units.rsdKwMonth'))}
            {field(K.meteringFee, t('settings.tariff.meteringFee'), t('settings.units.rsdMonth'))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <Card>
          <CardContent className="p-6">
            <h2 className="text-lg font-bold text-text-primary">{t('settings.co2.title')}</h2>
            <p className="text-sm text-text-muted mb-5">{t('settings.co2.note')}</p>
            {field(K.co2, t('settings.co2.factor'), t('settings.units.kgKwh'), 'max-w-xs')}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <h2 className="text-lg font-bold text-text-primary">{t('settings.shop.title')}</h2>
            <p className="text-sm text-text-muted mb-5">{t('settings.shop.note')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {field(K.shipping, t('settings.shop.shipping'), 'RSD')}
              {field(K.freeFrom, t('settings.shop.freeFrom'), 'RSD')}
              {field(K.vat, t('settings.shop.vat'), '%')}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="fixed bottom-0 right-0 left-0 lg:left-64 z-20 border-t border-surface-border bg-surface-card/95 backdrop-blur px-6 py-3 flex items-center justify-end gap-3">
        <span className="text-sm text-text-muted mr-auto" aria-live="polite">
          {changed.length > 0 ? t('settings.unsaved', { count: changed.length }) : t('settings.noChanges')}
        </span>
        <Button
          type="button"
          variant="secondary"
          disabled={changed.length === 0 || save.isPending}
          onClick={() => {
            setForm(saved);
            setSubmitted(false);
          }}
        >
          <RotateCcw className="w-4 h-4 mr-1.5" />
          {t('settings.reset')}
        </Button>
        <Button type="submit" disabled={changed.length === 0} isLoading={save.isPending}>
          {t('settings.save')}
        </Button>
      </div>
    </form>
  );
}

function NumberInput({
  id,
  value,
  unit,
  invalid,
  label,
  title,
  onChange,
}: {
  id: string;
  value: string;
  unit: string;
  invalid: boolean;
  label?: string;
  title?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative">
      <Input
        id={id}
        inputMode="decimal"
        value={value}
        title={title}
        aria-label={label}
        aria-invalid={invalid}
        aria-describedby={invalid ? `${id}-help` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cn('pr-20 tabular-nums', invalid && 'border-red-500 focus-visible:border-red-500')}
      />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-text-muted">{unit}</span>
    </div>
  );
}
