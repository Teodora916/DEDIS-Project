import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Lightbulb, Plus, Trash2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/Select';
import { RangeSlider } from '@/components/ui/RangeSlider';
import { BillingCard } from '@/components/calculator/BillingCard';
import {
  BillComparison,
  ProjectionChart,
  RecommendedProducts,
  ResultActions,
  ResultKpis,
  ResultPlaceholder,
} from '@/components/calculator/ResultParts';
import { LedCalculationReport } from '@/components/calculator/CalculationReport';
import { BULB_TYPES, calculatorApi, type BulbType } from '@/api/calculator';
import { useCalculatorStore } from '@/stores/calculatorStore';
import { SESSIONS_KEY, toLedInput, usePdfExport } from '@/components/calculator/calculatorHelpers';
import { formatNumber, formatRSD } from '@/lib/utils';

export function LEDCalculatorPage() {
  const { t } = useTranslation('calculator');
  const {
    billing,
    lightingGroups,
    addLightingGroup,
    updateLightingGroup,
    removeLightingGroup,
    ledResult,
    setLedResult,
  } = useCalculatorStore();

  const calculate = useMutation({
    mutationFn: calculatorApi.calculateLed,
    onSuccess: setLedResult,
  });

  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: calculatorApi.saveLed,
    onSuccess: (result) => {
      setLedResult(result);
      toast.success(t('results.saved'));
      queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
    },
    onError: (err) => toast.error(err.message),
  });

  const { reportRef, exporting, exportPdf } = usePdfExport(t('report.fileLed'));

  const input = () => toLedInput(billing, lightingGroups, (n) => t('led.roomFallback', { n }));
  const handleCalculate = () => calculate.mutate(input());

  const dual = billing.tariffType === 'Dual';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 min-h-screen">
      <div className="mb-8">
        <h1 className="text-3xl md:text-4xl font-display font-bold text-text-primary mb-2">{t('led.title')}</h1>
        <p className="text-text-muted">{t('led.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-8">
        {/* Inputs */}
        <div className="flex flex-col gap-6">
          <BillingCard />

          <div className="flex items-center justify-between">
            <h2 className="text-xl font-display font-semibold flex items-center gap-2">
              <Lightbulb className="w-5 h-5 text-primary" /> {t('led.lighting')}
            </h2>
            <Button variant="secondary" size="sm" onClick={addLightingGroup} leftIcon={<Plus className="w-4 h-4" />}>
              {t('led.addRoom')}
            </Button>
          </div>

          <div className="flex flex-col gap-4">
            <AnimatePresence>
              {lightingGroups.map((group, index) => (
                <motion.div
                  key={group.id}
                  initial={{ opacity: 0, height: 0, overflow: 'hidden' }}
                  animate={{ opacity: 1, height: 'auto', transitionEnd: { overflow: 'visible' } }}
                  exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                >
                  <Card>
                    <CardContent className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 relative">
                      <button
                        type="button"
                        onClick={() => removeLightingGroup(group.id)}
                        className="absolute top-4 right-4 text-text-muted hover:text-red-500 transition-colors"
                        aria-label={t('led.remove')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <div>
                        <label htmlFor={`room-${group.id}`} className="text-xs font-semibold text-text-muted mb-1 block">
                          {t('led.roomName')}
                        </label>
                        <Input
                          id={`room-${group.id}`}
                          placeholder={t('led.roomFallback', { n: index + 1 })}
                          maxLength={100}
                          value={group.roomName}
                          onChange={(e) => updateLightingGroup(group.id, { roomName: e.target.value })}
                        />
                      </div>

                      <div>
                        <span className="text-xs font-semibold text-text-muted mb-1 block">{t('led.bulbType')}</span>
                        <Select
                          aria-label={t('led.bulbType')}
                          options={BULB_TYPES.map((b) => ({ value: b, label: t(`bulbTypes.${b}`) }))}
                          value={group.bulbType}
                          onChange={(v) => updateLightingGroup(group.id, { bulbType: v as BulbType })}
                        />
                      </div>

                      <div>
                        <label htmlFor={`watts-${group.id}`} className="text-xs font-semibold text-text-muted mb-1 block">
                          {t('led.wattage')}
                        </label>
                        <Input
                          id={`watts-${group.id}`}
                          type="number"
                          min={1}
                          max={1000}
                          value={group.wattageOld}
                          onChange={(e) => updateLightingGroup(group.id, { wattageOld: Number(e.target.value) })}
                        />
                      </div>

                      <div>
                        <span className="text-xs font-semibold text-text-muted mb-1 block">{t('led.bulbCount')}</span>
                        <div className="flex items-center">
                          <Button
                            variant="secondary"
                            size="icon"
                            className="h-10 rounded-r-none border-r-0"
                            aria-label="-"
                            onClick={() => updateLightingGroup(group.id, { bulbCount: Math.max(1, group.bulbCount - 1) })}
                          >
                            -
                          </Button>
                          <Input
                            type="number"
                            aria-label={t('led.bulbCount')}
                            className="h-10 rounded-none text-center border-x-0"
                            min={1}
                            max={1000}
                            value={group.bulbCount}
                            onChange={(e) =>
                              updateLightingGroup(group.id, { bulbCount: Math.max(1, Math.min(1000, Number(e.target.value))) })
                            }
                          />
                          <Button
                            variant="secondary"
                            size="icon"
                            className="h-10 rounded-l-none border-l-0"
                            aria-label="+"
                            onClick={() => updateLightingGroup(group.id, { bulbCount: Math.min(1000, group.bulbCount + 1) })}
                          >
                            +
                          </Button>
                        </div>
                      </div>

                      <div className="sm:col-span-2 mt-2 space-y-6">
                        {dual ? (
                          <>
                            <HoursSlider
                              label={t('led.hoursDay')}
                              value={group.dailyUsageHoursHighTariff}
                              onChange={(v) => updateLightingGroup(group.id, { dailyUsageHoursHighTariff: v })}
                            />
                            <HoursSlider
                              label={t('led.hoursNight')}
                              value={group.dailyUsageHoursLowTariff}
                              valueClass="text-blue-500"
                              onChange={(v) => updateLightingGroup(group.id, { dailyUsageHoursLowTariff: v })}
                            />
                          </>
                        ) : (
                          <HoursSlider
                            label={t('led.hours')}
                            min={0.5}
                            value={group.dailyUsageHours}
                            onChange={(v) => updateLightingGroup(group.id, { dailyUsageHours: v })}
                          />
                        )}
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor={`price-${group.id}`} className="text-xs font-semibold text-text-muted mb-1 block">
                          {t('led.ledPrice')}
                        </label>
                        <Input
                          id={`price-${group.id}`}
                          type="number"
                          min={0}
                          placeholder={t('led.ledPriceHint')}
                          value={group.ledPricePerBulb ?? ''}
                          onChange={(e) =>
                            updateLightingGroup(group.id, {
                              ledPricePerBulb: e.target.value === '' ? null : Number(e.target.value),
                            })
                          }
                        />
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>

            {lightingGroups.length === 0 && (
              <div className="text-center py-12 bg-surface-subtle border border-surface-border border-dashed rounded-xl">
                <p className="text-text-muted mb-4">{t('led.empty')}</p>
                <Button onClick={addLightingGroup}>{t('led.addRoom')}</Button>
              </div>
            )}
          </div>

          <Button
            size="xl"
            className="w-full mt-4"
            onClick={handleCalculate}
            disabled={lightingGroups.length === 0}
            isLoading={calculate.isPending}
          >
            {t('results.calculate')}
          </Button>
        </div>

        {/* Results */}
        <div className="relative">
          <div className="sticky top-24">
            {!ledResult || calculate.isPending ? (
              <ResultPlaceholder loading={calculate.isPending} />
            ) : (
              <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col gap-6">
                <h3 className="font-display font-semibold text-lg">{t('results.title')}</h3>

                <ResultActions
                  savedAt={ledResult.savedAt}
                  onSave={() => save.mutate(input())}
                  saving={save.isPending}
                  onExportPdf={exportPdf}
                  exporting={exporting}
                />

                <ResultKpis
                  annualSavingsRsd={ledResult.totalAnnualSavingsRsd}
                  annualSavingsKwh={ledResult.totalAnnualSavingsKwh}
                  paybackMonths={ledResult.paybackMonths}
                  co2Kg={ledResult.co2ReductionKgPerYear}
                  investmentRsd={ledResult.totalInvestmentRsd}
                />

                <BillComparison bill={ledResult.bill} />
                <ProjectionChart rows={ledResult.tenYearProjection} />

                {ledResult.groupResults.length > 0 && (
                  <Card>
                    <CardContent className="p-6">
                      <h3 className="font-display font-semibold text-lg mb-4">{t('led.perRoom')}</h3>
                      <div className="flex flex-col divide-y divide-surface-border">
                        {ledResult.groupResults.map((r, i) => (
                          <div key={i} className="py-3 flex justify-between items-center text-sm gap-4">
                            <div>
                              <div className="font-medium text-text-primary">{r.roomName}</div>
                              <div className="text-text-muted text-xs">
                                {t('led.groupLine', { count: r.bulbCount, old: r.wattageOld, led: r.wattageLed })}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-bold text-accent">{t('led.perYear', { amount: formatRSD(r.annualSavingsRsd) })}</div>
                              <div className="text-xs text-text-muted">
                                {t('led.lessPower', { value: formatNumber(r.wattageSavingPercent) })}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                <RecommendedProducts products={ledResult.recommendedProducts} />
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {exporting && ledResult && <LedCalculationReport ref={reportRef} result={ledResult} billing={billing} />}
    </div>
  );
}

function HoursSlider({
  label,
  value,
  onChange,
  min = 0,
  valueClass = 'text-primary',
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  valueClass?: string;
}) {
  return (
    <div>
      <div className="text-xs font-semibold text-text-muted mb-3 flex justify-between">
        <span>{label}</span>
        <span className={`${valueClass} font-bold`}>{formatNumber(value, 1)} h</span>
      </div>
      <RangeSlider label={label} min={min} max={24} step={0.5} value={value} onChange={onChange} />
    </div>
  );
}
