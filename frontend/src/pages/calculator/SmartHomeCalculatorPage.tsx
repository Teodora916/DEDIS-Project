import type { ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Info, Lightbulb, Minus, Plug, Plus, Thermometer, Zap } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/Select';
import { ScoreRing } from '@/components/ui/ScoreRing';
import { BillingCard } from '@/components/calculator/BillingCard';
import {
  BillComparison,
  ProjectionChart,
  RecommendedProducts,
  ResultKpis,
  ResultActions,
  ResultPlaceholder,
} from '@/components/calculator/ResultParts';
import { SESSIONS_KEY, toSmartHomeInput, usePaybackLabel, usePdfExport } from '@/components/calculator/calculatorHelpers';
import { SmartHomeCalculationReport } from '@/components/calculator/CalculationReport';
import {
  AUTOMATION_TYPES,
  HEATING_TYPES,
  STANDBY_DEVICE_TYPES,
  THERMOSTAT_TYPES,
  calculatorApi,
  type AutomationType,
  type HeatingType,
  type StandbyDeviceType,
  type ThermostatType,
} from '@/api/calculator';
import { useCalculatorStore } from '@/stores/calculatorStore';
import { cn, formatNumber, formatRSD } from '@/lib/utils';

const PROFILE_TYPES = STANDBY_DEVICE_TYPES.filter((d) => d !== 'Other');

const num = (raw: string) => (raw === '' ? 0 : Number(raw));

export function SmartHomeCalculatorPage() {
  const { t } = useTranslation('calculator');
  const payback = usePaybackLabel();
  const { billing, smartHome, setSmartHome, smartHomeResult, setSmartHomeResult, ledResult } = useCalculatorStore();

  const devices = smartHome.standby?.devices ?? [];
  const quantityOf = (type: StandbyDeviceType) => devices.find((d) => d.deviceType === type)?.quantity ?? 0;
  const other = devices.find((d) => d.deviceType === 'Other');

  const setDevices = (next: typeof devices) => {
    // Plugs can only cover devices that are still on the list
    const present = new Set(next.map((d) => d.deviceType));
    const plug = smartHome.smartPlug;
    setSmartHome({
      standby: { devices: next },
      smartPlug: plug ? withPlugCount({ ...plug, deviceTypes: plug.deviceTypes.filter((x) => present.has(x)) }, next) : null,
    });
  };

  const setQuantity = (type: StandbyDeviceType, quantity: number) => {
    const rest = devices.filter((d) => d.deviceType !== type);
    setDevices(quantity > 0 ? [...rest, { deviceType: type, quantity }] : rest);
  };

  const setOther = (patch: { customName?: string; customStandbyWatts?: number | null; quantity?: number } | null) => {
    const rest = devices.filter((d) => d.deviceType !== 'Other');
    if (patch === null) return setDevices(rest);
    setDevices([
      ...rest,
      { deviceType: 'Other', quantity: 1, customName: '', customStandbyWatts: 5, ...(other ?? {}), ...patch },
    ]);
  };

  const togglePlug = (type: StandbyDeviceType) => {
    const plug = smartHome.smartPlug ?? { deviceTypes: [], smartPlugCount: 0, smartPlugPriceRsd: 1800 };
    const deviceTypes = plug.deviceTypes.includes(type)
      ? plug.deviceTypes.filter((x) => x !== type)
      : [...plug.deviceTypes, type];
    setSmartHome({ smartPlug: deviceTypes.length ? withPlugCount({ ...plug, deviceTypes }, devices) : null });
  };

  const thermostat = smartHome.thermostat;
  const automation = smartHome.lightingAutomation;
  const suggestedLightingKwh = ledResult ? Math.round(ledResult.totalLedAnnualKwh / 12) : 30;

  const calculate = useMutation({ mutationFn: calculatorApi.calculateSmartHome, onSuccess: setSmartHomeResult });
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: calculatorApi.saveSmartHome,
    onSuccess: (result) => {
      setSmartHomeResult(result);
      toast.success(t('results.saved'));
      queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
    },
    onError: (err) => toast.error(err.message),
  });
  const { reportRef, exporting, exportPdf } = usePdfExport(t('report.fileSmartHome'));
  const hasModule = devices.length > 0 || thermostat !== null || (automation?.automationTypes.length ?? 0) > 0;
  const r = smartHomeResult;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 min-h-screen">
      <div className="mb-8">
        <h1 className="text-3xl md:text-4xl font-display font-bold text-text-primary mb-2">{t('smartHome.title')}</h1>
        <p className="text-text-muted">{t('smartHome.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-8">
        {/* Inputs */}
        <div className="flex flex-col gap-6">
          <BillingCard />

          <label className="flex items-center gap-3 p-4 rounded-2xl border border-surface-border bg-surface-card cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[var(--color-primary)]"
              checked={smartHome.hasLedLighting}
              onChange={(e) => setSmartHome({ hasLedLighting: e.target.checked })}
            />
            <span className="text-sm text-text-primary">{t('smartHome.hasLed')}</span>
          </label>

          {/* Standby */}
          <Section icon={<Zap className="w-5 h-5 text-accent" />} title={t('smartHome.standby.title')} description={t('smartHome.standby.description')}>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {PROFILE_TYPES.map((type) => {
                const q = quantityOf(type);
                return (
                  <div
                    key={type}
                    className={cn(
                      'rounded-xl border p-3 flex flex-col gap-2 transition-colors',
                      q > 0 ? 'border-primary bg-primary/5' : 'border-surface-border bg-surface-subtle',
                    )}
                  >
                    <span className="text-sm font-medium text-text-primary leading-tight">{t(`deviceTypes.${type}`)}</span>
                    <Stepper
                      value={q}
                      label={t(`deviceTypes.${type}`)}
                      onChange={(v) => setQuantity(type, v)}
                    />
                  </div>
                );
              })}
            </div>

            <div className="mt-4">
              {other ? (
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_8rem_auto] gap-3 items-end">
                  <div>
                    <label htmlFor="other-name" className="text-xs font-semibold text-text-muted mb-1 block">
                      {t('smartHome.standby.otherName')}
                    </label>
                    <Input
                      id="other-name"
                      maxLength={100}
                      value={other.customName ?? ''}
                      onChange={(e) => setOther({ customName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor="other-watts" className="text-xs font-semibold text-text-muted mb-1 block">
                      {t('smartHome.standby.otherWatts')}
                    </label>
                    <Input
                      id="other-watts"
                      type="number"
                      min={0}
                      max={200}
                      step="0.1"
                      value={other.customStandbyWatts ?? ''}
                      onChange={(e) => setOther({ customStandbyWatts: e.target.value === '' ? null : Number(e.target.value) })}
                    />
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setOther(null)}>
                    {t('smartHome.standby.removeOther')}
                  </Button>
                </div>
              ) : (
                <Button variant="secondary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setOther({})}>
                  {t('smartHome.standby.addOther')}
                </Button>
              )}
            </div>
          </Section>

          {/* Smart plugs */}
          <Section icon={<Plug className="w-5 h-5 text-primary" />} title={t('smartHome.plugs.title')} description={t('smartHome.plugs.description')}>
            {devices.length === 0 ? (
              <p className="text-sm text-text-muted">{t('smartHome.plugs.needDevices')}</p>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {devices.map((d) => {
                    const on = smartHome.smartPlug?.deviceTypes.includes(d.deviceType) ?? false;
                    return (
                      <button
                        key={d.deviceType}
                        type="button"
                        aria-pressed={on}
                        onClick={() => togglePlug(d.deviceType)}
                        className={cn(
                          'px-3 py-1.5 rounded-full border text-sm transition-colors',
                          on ? 'bg-primary text-white border-primary' : 'bg-surface-subtle border-surface-border text-text-secondary',
                        )}
                      >
                        {d.deviceType === 'Other' && d.customName ? d.customName : t(`deviceTypes.${d.deviceType}`)}
                        {d.quantity > 1 && ` × ${d.quantity}`}
                      </button>
                    );
                  })}
                </div>
                {smartHome.smartPlug && (
                  <div className="grid grid-cols-2 gap-4 items-end">
                    <div className="text-sm text-text-secondary">
                      {t('smartHome.plugs.count', { count: smartHome.smartPlug.smartPlugCount })}
                    </div>
                    <div>
                      <label htmlFor="plug-price" className="text-xs font-semibold text-text-muted mb-1 block">
                        {t('smartHome.plugs.price')}
                      </label>
                      <Input
                        id="plug-price"
                        type="number"
                        min={0}
                        value={smartHome.smartPlug.smartPlugPriceRsd}
                        onChange={(e) =>
                          setSmartHome({ smartPlug: { ...smartHome.smartPlug!, smartPlugPriceRsd: num(e.target.value) } })
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </Section>

          {/* Thermostat */}
          <Section
            icon={<Thermometer className="w-5 h-5 text-amber-500" />}
            title={t('smartHome.thermostat.title')}
            description={t('smartHome.thermostat.description')}
            enabled={thermostat !== null}
            onToggle={(on) =>
              setSmartHome({
                thermostat: on
                  ? { heatingType: 'Electric', currentThermostatType: 'Mechanical', monthlyHeatingCostRsd: 8000, zoneCount: 1, smartThermostatPriceRsd: 15000 }
                  : null,
              })
            }
          >
            {thermostat && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="text-xs font-semibold text-text-muted mb-1 block">{t('smartHome.thermostat.heating')}</span>
                  <Select
                    aria-label={t('smartHome.thermostat.heating')}
                    options={HEATING_TYPES.map((h) => ({ value: h, label: t(`heatingTypes.${h}`) }))}
                    value={thermostat.heatingType}
                    onChange={(v) => setSmartHome({ thermostat: { ...thermostat, heatingType: v as HeatingType } })}
                  />
                </div>
                <div>
                  <span className="text-xs font-semibold text-text-muted mb-1 block">{t('smartHome.thermostat.current')}</span>
                  <Select
                    aria-label={t('smartHome.thermostat.current')}
                    options={THERMOSTAT_TYPES.map((h) => ({ value: h, label: t(`thermostatTypes.${h}`) }))}
                    value={thermostat.currentThermostatType}
                    onChange={(v) => setSmartHome({ thermostat: { ...thermostat, currentThermostatType: v as ThermostatType } })}
                  />
                </div>
                <NumberField
                  id="heating-cost"
                  label={t('smartHome.thermostat.monthlyCost')}
                  value={thermostat.monthlyHeatingCostRsd}
                  onChange={(v) => setSmartHome({ thermostat: { ...thermostat, monthlyHeatingCostRsd: v } })}
                />
                <NumberField
                  id="heating-zones"
                  label={t('smartHome.thermostat.zones')}
                  value={thermostat.zoneCount}
                  min={1}
                  max={20}
                  onChange={(v) => setSmartHome({ thermostat: { ...thermostat, zoneCount: Math.max(1, v) } })}
                />
                <NumberField
                  id="thermostat-price"
                  label={t('smartHome.thermostat.price')}
                  value={thermostat.smartThermostatPriceRsd}
                  onChange={(v) => setSmartHome({ thermostat: { ...thermostat, smartThermostatPriceRsd: v } })}
                />
              </div>
            )}
          </Section>

          {/* Lighting automation */}
          <Section
            icon={<Lightbulb className="w-5 h-5 text-yellow-500" />}
            title={t('smartHome.automation.title')}
            description={t('smartHome.automation.description')}
            enabled={automation !== null}
            onToggle={(on) =>
              setSmartHome({
                lightingAutomation: on
                  ? { monthlyLightingKwh: suggestedLightingKwh, automationTypes: ['MotionSensor'], equipmentCostRsd: 4000 }
                  : null,
              })
            }
          >
            {automation && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <NumberField
                    id="lighting-kwh"
                    label={t('smartHome.automation.monthlyKwh')}
                    hint={ledResult ? t('smartHome.automation.fromLed') : undefined}
                    value={automation.monthlyLightingKwh}
                    onChange={(v) => setSmartHome({ lightingAutomation: { ...automation, monthlyLightingKwh: v } })}
                  />
                  <NumberField
                    id="automation-cost"
                    label={t('smartHome.automation.equipment')}
                    value={automation.equipmentCostRsd}
                    onChange={(v) => setSmartHome({ lightingAutomation: { ...automation, equipmentCostRsd: v } })}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {AUTOMATION_TYPES.map((a) => {
                    const on = automation.automationTypes.includes(a);
                    return (
                      <button
                        key={a}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          setSmartHome({
                            lightingAutomation: {
                              ...automation,
                              automationTypes: on
                                ? automation.automationTypes.filter((x) => x !== a)
                                : [...automation.automationTypes, a as AutomationType],
                            },
                          })
                        }
                        className={cn(
                          'px-3 py-1.5 rounded-full border text-sm transition-colors',
                          on ? 'bg-primary text-white border-primary' : 'bg-surface-subtle border-surface-border text-text-secondary',
                        )}
                      >
                        {t(`automationTypes.${a}`)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </Section>

          <Button
            size="xl"
            className="w-full mt-2"
            disabled={!hasModule}
            isLoading={calculate.isPending}
            onClick={() => calculate.mutate(toSmartHomeInput(billing, smartHome))}
          >
            {t('results.calculate')}
          </Button>
          {!hasModule && <p className="text-sm text-text-muted text-center -mt-4">{t('smartHome.needModule')}</p>}
        </div>

        {/* Results */}
        <div className="relative">
          <div className="sticky top-24">
            {!r || calculate.isPending ? (
              <ResultPlaceholder loading={calculate.isPending} />
            ) : (
              <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col gap-6">
                <ResultActions
                  savedAt={r.savedAt}
                  onSave={() => save.mutate(toSmartHomeInput(billing, smartHome))}
                  saving={save.isPending}
                  onExportPdf={exportPdf}
                  exporting={exporting}
                />

                <Card>
                  <CardContent className="p-6 flex flex-col sm:flex-row items-center gap-6">
                    <ScoreRing score={r.smartHomeScore} grade={r.scoreGrade} size={130} />
                    <div className="flex-1 space-y-2">
                      <h3 className="font-display font-semibold text-lg">{t('smartHome.score')}</h3>
                      <ul className="space-y-1.5">
                        {r.scoreInsights.map((i) => (
                          <li key={i.code} className="flex gap-2 text-sm text-text-secondary">
                            <Info className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
                            {t(`insights.${i.code}`, { amount: formatRSD(i.value ?? 0) })}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </CardContent>
                </Card>

                <ResultKpis
                  annualSavingsRsd={r.totalAnnualSavingsRsd}
                  annualSavingsKwh={r.totalAnnualSavingsKwh}
                  paybackMonths={r.paybackMonths}
                  co2Kg={r.co2ReductionKgPerYear}
                  investmentRsd={r.totalInvestmentRsd}
                />

                <Card>
                  <CardContent className="p-6">
                    <h3 className="font-display font-semibold text-lg mb-4">{t('smartHome.breakdown')}</h3>
                    <div className="flex flex-col divide-y divide-surface-border text-sm">
                      {r.standbyResult && (
                        <Row
                          label={t('smartHome.standby.title')}
                          main={t('smartHome.standby.cost', { amount: formatRSD(r.standbyResult.totalAnnualCostRsd) })}
                          sub={t('smartHome.kwhYear', { kwh: formatNumber(r.standbyResult.totalAnnualKwh) })}
                          negative
                        />
                      )}
                      {r.smartPlugResult && (
                        <Row
                          label={t('smartHome.plugs.title')}
                          main={t('led.perYear', { amount: formatRSD(r.smartPlugResult.annualSavingsRsd) })}
                          sub={`${t('results.payback')}: ${payback(r.smartPlugResult.paybackMonths)}`}
                        />
                      )}
                      {r.thermostatResult && (
                        <Row
                          label={t('smartHome.thermostat.title')}
                          main={t('led.perYear', { amount: formatRSD(r.thermostatResult.annualSavingsRsd) })}
                          sub={`${formatNumber(r.thermostatResult.savingsPercent)} % · ${t('results.payback')}: ${payback(r.thermostatResult.paybackMonths)}`}
                        />
                      )}
                      {r.lightingAutomationResult && (
                        <Row
                          label={t('smartHome.automation.title')}
                          main={t('led.perYear', { amount: formatRSD(r.lightingAutomationResult.totalAnnualSavingsRsd) })}
                          sub={`${formatNumber(r.lightingAutomationResult.totalSavingsPercent)} % · ${t('results.payback')}: ${payback(r.lightingAutomationResult.paybackMonths)}`}
                        />
                      )}
                    </div>
                  </CardContent>
                </Card>

                <BillComparison bill={r.bill} />
                <ProjectionChart rows={r.tenYearProjection} />
                <RecommendedProducts products={r.recommendedProducts} />
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {exporting && r && <SmartHomeCalculationReport ref={reportRef} result={r} billing={billing} />}
    </div>
  );
}

/** Plug count follows the number of covered device units. */
function withPlugCount<T extends { deviceTypes: StandbyDeviceType[]; smartPlugCount: number }>(
  plug: T,
  devices: { deviceType: StandbyDeviceType; quantity: number }[],
): T {
  const count = devices.filter((d) => plug.deviceTypes.includes(d.deviceType)).reduce((s, d) => s + d.quantity, 0);
  return { ...plug, smartPlugCount: count };
}

function Section({
  icon,
  title,
  description,
  enabled,
  onToggle,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  enabled?: boolean;
  onToggle?: (on: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              {icon} {title}
            </CardTitle>
            <CardDescription className="mt-1">{description}</CardDescription>
          </div>
          {onToggle && (
            <input
              type="checkbox"
              aria-label={title}
              className="mt-1 h-5 w-5 accent-[var(--color-primary)] cursor-pointer"
              checked={enabled}
              onChange={(e) => onToggle(e.target.checked)}
            />
          )}
        </div>
      </CardHeader>
      {(enabled ?? true) && <CardContent>{children}</CardContent>}
    </Card>
  );
}

function Stepper({ value, label, onChange }: { value: number; label: string; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between">
      <button
        type="button"
        aria-label={`${label} -`}
        className="h-7 w-7 rounded-lg border border-surface-border flex items-center justify-center disabled:opacity-40"
        disabled={value === 0}
        onClick={() => onChange(Math.max(0, value - 1))}
      >
        <Minus className="w-3 h-3" />
      </button>
      <span className="font-bold text-text-primary tabular-nums">{value}</span>
      <button
        type="button"
        aria-label={`${label} +`}
        className="h-7 w-7 rounded-lg border border-surface-border flex items-center justify-center disabled:opacity-40"
        disabled={value >= 50}
        onClick={() => onChange(Math.min(50, value + 1))}
      >
        <Plus className="w-3 h-3" />
      </button>
    </div>
  );
}

function NumberField({
  id,
  label,
  value,
  onChange,
  hint,
  min = 0,
  max,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (v: number) => void;
  hint?: string;
  min?: number;
  max?: number;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-xs font-semibold text-text-muted mb-1 block">
        {label}
      </label>
      <Input id={id} type="number" min={min} max={max} value={value} onChange={(e) => onChange(num(e.target.value))} />
      {hint && <p className="text-xs text-text-muted mt-1">{hint}</p>}
    </div>
  );
}

function Row({ label, main, sub, negative }: { label: string; main: string; sub: string; negative?: boolean }) {
  return (
    <div className="py-3 flex justify-between items-center gap-4">
      <div className="font-medium text-text-primary">{label}</div>
      <div className="text-right">
        <div className={cn('font-bold', negative ? 'text-red-500' : 'text-accent')}>{main}</div>
        <div className="text-xs text-text-muted">{sub}</div>
      </div>
    </div>
  );
}
