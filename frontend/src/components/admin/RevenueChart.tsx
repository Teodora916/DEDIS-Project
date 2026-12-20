import { useTranslation } from 'react-i18next';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getLocale } from '@/i18n/config';
import { formatRSD } from '@/lib/utils';

export interface RevenuePoint {
  key: string;
  /** Axis label */
  short: string;
  /** Tooltip and table label */
  long: string;
  revenue: number;
  orders: number;
}

/**
 * Revenue per day, week or month as bars. Single series, so no legend: the card heading says what is plotted.
 * A table under the chart carries the same numbers.
 */
export function RevenueChart({ points, periodLabel }: { points: RevenuePoint[]; periodLabel: string }) {
  const { t } = useTranslation('admin');
  const compact = new Intl.NumberFormat(getLocale(), { notation: 'compact', maximumFractionDigits: 1 });

  return (
    <>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="var(--color-surface-border)" />
            <XAxis
              dataKey="short"
              tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
              axisLine={{ stroke: 'var(--color-surface-border)' }}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={24}
            />
            <YAxis
              tickFormatter={(v: number) => compact.format(v)}
              tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={48}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-surface-subtle)' }}
              content={({ active, payload }) => <RevenueTooltip active={active} point={payload?.[0]?.payload as RevenuePoint | undefined} />}
            />
            <Bar dataKey="revenue" fill="var(--color-primary)" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-text-muted hover:text-primary w-fit">{t('dashboard.showTable')}</summary>
        <div className="max-h-64 overflow-y-auto mt-2">
          <table className="w-full">
            <thead>
              <tr className="text-left text-text-muted border-b border-surface-border">
                <th className="font-medium py-1.5">{periodLabel}</th>
                <th className="font-medium py-1.5 text-right">{t('dashboard.ordersColumn')}</th>
                <th className="font-medium py-1.5 text-right">{t('dashboard.revenue')}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.key} className="border-b border-surface-border last:border-0">
                  <td className="py-1.5">{p.long}</td>
                  <td className="py-1.5 text-right">{p.orders}</td>
                  <td className="py-1.5 text-right">{formatRSD(p.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

function RevenueTooltip({ active, point }: { active?: boolean; point?: RevenuePoint }) {
  const { t } = useTranslation('admin');
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border border-surface-border bg-surface-card px-3 py-2 shadow-md text-sm">
      <p className="text-text-muted mb-1">{point.long}</p>
      <p className="font-semibold text-text-primary">{formatRSD(point.revenue)}</p>
      <p className="text-text-secondary">{t('dashboard.ordersCount', { count: point.orders })}</p>
    </div>
  );
}
