import { forwardRef, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import type {
  BillComparisonDto,
  BillingInputDto,
  ConsumptionZone,
  LedCalculatorResultDto,
  SmartHomeCalculatorResultDto,
  YearlyProjectionDto,
} from '@/api/calculator';
import { PDF_BLOCK_ATTR, PDF_REPORT_ATTR } from '@/lib/pdfExport';
import { formatKwh, formatNumber, formatRSD } from '@/lib/utils';
import { getLocale } from '@/i18n/config';
import { usePaybackLabel } from './calculatorHelpers';

/*
 * Printable reports for FR-07. They are rendered off-screen only while a PDF is being created.
 * Styles are inline hex values on purpose: html2canvas does not understand every colour
 * function Tailwind can emit, and the PDF should look the same in light and dark mode.
 */

const c = {
  text: '#0F2419',
  secondary: '#3D6B52',
  muted: '#6B9E80',
  primary: '#1A6B3A',
  accent: '#22C55E',
  red: '#EF4444',
  border: '#D1E7DA',
  subtle: '#EEF7F2',
};

const WIDTH = 794; // A4 width at 96 dpi

const s = {
  root: {
    position: 'fixed',
    left: -10000,
    top: 0,
    width: WIDTH,
    padding: 40,
    boxSizing: 'border-box',
    background: '#ffffff',
    color: c.text,
    // A system font: html2canvas mis-measures spaces in the web font
    fontFamily: 'Arial, Helvetica, sans-serif',
    fontSize: 13,
    lineHeight: 1.45,
  },
  h2: { fontSize: 15, fontWeight: 700, margin: '0 0 10px', color: c.text, fontFamily: 'inherit' },
  section: { marginBottom: 22 },
  box: { border: `1px solid ${c.border}`, borderRadius: 10, padding: '10px 12px', background: c.subtle },
  label: { fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4, color: c.muted },
  value: { fontSize: 14, fontWeight: 700, color: c.text, marginTop: 2 },
  grid: (cols: number) => ({ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 10 }),
  th: { textAlign: 'left', padding: '6px 4px', fontSize: 11, color: c.muted, borderBottom: `1px solid ${c.border}` },
  td: { padding: '7px 4px', borderBottom: `1px solid ${c.border}`, verticalAlign: 'top' },
} satisfies Record<string, CSSProperties | ((n: number) => CSSProperties)>;

const right: CSSProperties = { textAlign: 'right' };
/** Spread on sections and rows so a page break never cuts through them. */
const block = { [PDF_BLOCK_ATTR]: '' };

interface ShellProps {
  title: string;
  billing: BillingInputDto;
  bill: BillComparisonDto;
  savedAt: string | null;
  kpis: { label: string; value: string; highlight?: boolean }[];
  projection: YearlyProjectionDto[];
  children: ReactNode;
}

/** Header, household parameters, summary, EPS bill, projection and footer shared by both reports. */
const ReportShell = forwardRef<HTMLDivElement, ShellProps>(function ReportShell(
  { title, billing, bill, savedAt, kpis, projection, children },
  ref,
) {
  const { t } = useTranslation('calculator');
  const date = (iso?: string | null) =>
    new Intl.DateTimeFormat(getLocale(), { dateStyle: 'long' }).format(iso ? new Date(iso) : new Date());
  const zone = (z: ConsumptionZone) => t(`billing.zones.${z}`);

  const params = [
    { label: t('billing.tariffType'), value: t(`billing.tariff.${billing.tariffType}`) },
    { label: t('report.power'), value: t('report.powerValue', { value: formatNumber(billing.approvedPowerKw, 1) }) },
    {
      label: t('billing.zone'),
      value: bill.zoneBefore === bill.zoneAfter ? zone(bill.zoneBefore) : `${zone(bill.zoneBefore)} → ${zone(bill.zoneAfter)}`,
    },
    { label: t('report.consumption'), value: `${formatKwh(bill.monthlyKwhBefore)} → ${formatKwh(bill.monthlyKwhAfter)}` },
  ];

  return (
    <div ref={ref} style={s.root} {...{ [PDF_REPORT_ATTR]: '' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', paddingBottom: 16, marginBottom: 22, borderBottom: `2px solid ${c.primary}` }}>
        <div>
          <div style={{ fontSize: 24, fontWeight: 800, color: c.primary }}>LumiSave</div>
          <div style={{ fontSize: 11, color: c.muted }}>{t('report.tagline')}</div>
        </div>
        <div style={right}>
          <div style={{ fontSize: 17, fontWeight: 700 }}>{title}</div>
          <div style={{ fontSize: 11, color: c.muted }}>{t('report.generated', { date: date() })}</div>
          {savedAt && <div style={{ fontSize: 11, color: c.muted }}>{t('results.savedAt', { date: date(savedAt) })}</div>}
        </div>
      </div>

      <div style={s.section} {...block}>
        <h2 style={s.h2}>{t('report.household')}</h2>
        <div style={s.grid(4)}>
          {params.map((p) => (
            <div key={p.label} style={s.box}>
              <div style={s.label}>{p.label}</div>
              <div style={s.value}>{p.value}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={s.section} {...block}>
        <h2 style={s.h2}>{t('report.summary')}</h2>
        <div style={s.grid(kpis.length)}>
          {kpis.map((k) => (
            <div key={k.label} style={s.box}>
              <div style={s.label}>{k.label}</div>
              <div style={{ ...s.value, fontSize: 16, color: k.highlight ? c.primary : c.text }}>{k.value}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={s.section} {...block}>
        <h2 style={s.h2}>{t('results.bill')}</h2>
        <div style={s.grid(2)}>
          {[
            { label: t('results.billBefore'), amount: bill.monthlyBillBeforeRsd, kwh: bill.monthlyKwhBefore, z: bill.zoneBefore },
            { label: t('results.billAfter'), amount: bill.monthlyBillAfterRsd, kwh: bill.monthlyKwhAfter, z: bill.zoneAfter },
          ].map((b, i) => (
            <div key={b.label} style={s.box}>
              <div style={s.label}>{b.label}</div>
              <div style={{ ...s.value, fontSize: 20, color: i === 0 ? c.text : c.primary }}>{formatRSD(b.amount)}</div>
              <div style={{ fontSize: 11, color: c.secondary }}>
                {t('results.billZone', { zone: zone(b.z), kwh: formatKwh(b.kwh) })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {children}

      <div style={s.section} {...block}>
        <h2 style={s.h2}>{t('results.projection')}</h2>
        <LineChart
          width={WIDTH - 80}
          height={220}
          data={projection.map((p) => ({ year: p.year, without: Math.round(p.cumulativeCostWithout), with: Math.round(p.cumulativeCostWith) }))}
          margin={{ top: 5, right: 10, bottom: 0, left: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={c.border} vertical={false} />
          <XAxis dataKey="year" stroke={c.muted} fontSize={10} tickLine={false} />
          <YAxis stroke={c.muted} fontSize={10} tickLine={false} tickFormatter={(v: number) => formatNumber(v / 1000) + 'k'} />
          <Line type="monotone" dataKey="without" stroke={c.red} strokeWidth={2.5} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="with" stroke={c.accent} strokeWidth={2.5} dot={false} isAnimationActive={false} />
        </LineChart>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 24, fontSize: 11, color: c.secondary, marginTop: 6 }}>
          <Legend color={c.red} label={t('results.projectionWithout')} />
          <Legend color={c.accent} label={t('results.projectionWith')} />
        </div>
      </div>

      <div {...block} style={{ marginTop: 28, paddingTop: 12, borderTop: `1px solid ${c.border}`, fontSize: 10, color: c.muted, textAlign: 'center' }}>
        {t('report.disclaimer')}
      </div>
    </div>
  );
});

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <span style={{ width: 10, height: 10, borderRadius: 5, background: color, display: 'inline-block' }} />
      {label}
    </span>
  );
}

function useSummaryKpis(r: {
  totalAnnualSavingsRsd: number;
  totalAnnualSavingsKwh: number;
  totalInvestmentRsd: number;
  paybackMonths: number;
  co2ReductionKgPerYear: number;
}) {
  const { t } = useTranslation('calculator');
  const payback = usePaybackLabel();
  return [
    { label: t('results.annualSavings'), value: formatRSD(r.totalAnnualSavingsRsd), highlight: true },
    { label: t('results.kwhSaved'), value: formatKwh(r.totalAnnualSavingsKwh) },
    { label: t('results.investment'), value: formatRSD(r.totalInvestmentRsd) },
    { label: t('results.payback'), value: payback(r.paybackMonths) },
    { label: t('results.co2'), value: t('results.co2Unit', { value: formatNumber(r.co2ReductionKgPerYear) }) },
  ];
}

interface ReportProps<T> {
  result: T;
  billing: BillingInputDto;
}

export const LedCalculationReport = forwardRef<HTMLDivElement, ReportProps<LedCalculatorResultDto>>(
  function LedCalculationReport({ result, billing }, ref) {
    const { t } = useTranslation('calculator');
    const payback = usePaybackLabel();
    const kpis = useSummaryKpis(result);

    return (
      <ReportShell
        ref={ref}
        title={t('report.ledTitle')}
        billing={billing}
        bill={result.bill}
        savedAt={result.savedAt}
        kpis={kpis}
        projection={result.tenYearProjection}
      >
        <div style={s.section} {...block}>
          <h2 style={s.h2}>{t('led.perRoom')}</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={s.th}>{t('report.room')}</th>
                <th style={s.th}>{t('report.change')}</th>
                <th style={{ ...s.th, ...right }}>{t('results.kwhSaved')}</th>
                <th style={{ ...s.th, ...right }}>{t('report.savingPerYear')}</th>
                <th style={{ ...s.th, ...right }}>{t('results.payback')}</th>
              </tr>
            </thead>
            <tbody>
              {result.groupResults.map((g, i) => (
                <tr key={i} {...block}>
                  <td style={{ ...s.td, fontWeight: 600 }}>{g.roomName}</td>
                  <td style={{ ...s.td, color: c.secondary }}>
                    {t('led.groupLine', { count: g.bulbCount, old: g.wattageOld, led: g.wattageLed })}
                    <div style={{ fontSize: 11, color: c.muted }}>{t(`bulbTypes.${g.bulbType}`)}</div>
                  </td>
                  <td style={{ ...s.td, ...right }}>{formatKwh(g.annualSavingsKwh)}</td>
                  <td style={{ ...s.td, ...right, fontWeight: 700, color: c.primary }}>{formatRSD(g.annualSavingsRsd)}</td>
                  <td style={{ ...s.td, ...right }}>{payback(g.paybackMonths)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ReportShell>
    );
  },
);

export const SmartHomeCalculationReport = forwardRef<HTMLDivElement, ReportProps<SmartHomeCalculatorResultDto>>(
  function SmartHomeCalculationReport({ result: r, billing }, ref) {
    const { t } = useTranslation('calculator');
    const payback = usePaybackLabel();
    const kpis = useSummaryKpis(r);

    const modules = [
      r.smartPlugResult && {
        name: t('smartHome.plugs.title'),
        savings: r.smartPlugResult.annualSavingsRsd,
        investment: r.smartPlugResult.investmentRsd,
        payback: r.smartPlugResult.paybackMonths,
      },
      r.thermostatResult && {
        name: t('smartHome.thermostat.title'),
        savings: r.thermostatResult.annualSavingsRsd,
        investment: r.thermostatResult.investmentRsd,
        payback: r.thermostatResult.paybackMonths,
      },
      r.lightingAutomationResult && {
        name: t('smartHome.automation.title'),
        savings: r.lightingAutomationResult.totalAnnualSavingsRsd,
        investment: r.lightingAutomationResult.investmentRsd,
        payback: r.lightingAutomationResult.paybackMonths,
      },
    ].filter((m): m is NonNullable<typeof m> => Boolean(m));

    return (
      <ReportShell
        ref={ref}
        title={t('report.smartHomeTitle')}
        billing={billing}
        bill={r.bill}
        savedAt={r.savedAt}
        kpis={kpis}
        projection={r.tenYearProjection}
      >
        <div style={{ ...s.section, display: 'flex', gap: 16, alignItems: 'center' }} {...block}>
          <div style={{ ...s.box, textAlign: 'center', minWidth: 120 }}>
            <div style={s.label}>{t('smartHome.score')}</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: c.primary }}>{r.smartHomeScore}</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: c.secondary }}>{t('report.grade', { grade: r.scoreGrade })}</div>
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, color: c.secondary }}>
            {r.scoreInsights.map((i) => (
              <li key={i.code} style={{ marginBottom: 4 }}>
                {t(`insights.${i.code}`, { amount: formatRSD(i.value ?? 0) })}
              </li>
            ))}
          </ul>
        </div>

        {modules.length > 0 && (
          <div style={s.section} {...block}>
            <h2 style={s.h2}>{t('smartHome.breakdown')}</h2>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={s.th}>{t('report.module')}</th>
                  <th style={{ ...s.th, ...right }}>{t('report.savingPerYear')}</th>
                  <th style={{ ...s.th, ...right }}>{t('results.investment')}</th>
                  <th style={{ ...s.th, ...right }}>{t('results.payback')}</th>
                </tr>
              </thead>
              <tbody>
                {modules.map((m) => (
                  <tr key={m.name} {...block}>
                    <td style={{ ...s.td, fontWeight: 600 }}>{m.name}</td>
                    <td style={{ ...s.td, ...right, fontWeight: 700, color: c.primary }}>{formatRSD(m.savings)}</td>
                    <td style={{ ...s.td, ...right }}>{formatRSD(m.investment)}</td>
                    <td style={{ ...s.td, ...right }}>{payback(m.payback)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {r.standbyResult && r.standbyResult.deviceResults.length > 0 && (
          <div style={s.section} {...block}>
            <h2 style={s.h2}>{t('smartHome.standby.title')}</h2>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={s.th}>{t('report.device')}</th>
                  <th style={{ ...s.th, ...right }}>{t('report.quantity')}</th>
                  <th style={{ ...s.th, ...right }}>{t('report.standbyWatts')}</th>
                  <th style={{ ...s.th, ...right }}>{t('report.costPerYear')}</th>
                </tr>
              </thead>
              <tbody>
                {r.standbyResult.deviceResults.map((d, i) => (
                  <tr key={i} {...block}>
                    <td style={s.td}>{d.customName || t(`deviceTypes.${d.deviceType}`)}</td>
                    <td style={{ ...s.td, ...right }}>{d.quantity}</td>
                    <td style={{ ...s.td, ...right }}>{formatNumber(d.standbyWatts, 1)} W</td>
                    <td style={{ ...s.td, ...right, color: c.red }}>{formatRSD(d.totalAnnualCostRsd)}</td>
                  </tr>
                ))}
                <tr {...block}>
                  <td style={{ ...s.td, fontWeight: 700 }} colSpan={3}>{t('report.total')}</td>
                  <td style={{ ...s.td, ...right, fontWeight: 700, color: c.red }}>{formatRSD(r.standbyResult.totalAnnualCostRsd)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </ReportShell>
    );
  },
);
