import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/admin/fields';
import { StatTile } from '@/components/admin/StatTile';
import { RevenueChart, type RevenuePoint } from '@/components/admin/RevenueChart';
import { adminApi, SALES_GROUPINGS, type SalesGrouping, type SalesReportDto } from '@/api/admin';
import { getLocale } from '@/i18n/config';
import { cn, formatNumber, formatRSD, parseDay } from '@/lib/utils';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PRESETS = ['7d', '30d', '90d', '12m'] as const;
type Preset = (typeof PRESETS)[number];

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** From and to of a preset, ending today; 12 months start on the first day of a month so every bar is a whole month but the last. */
function presetRange(preset: Preset): { from: string; to: string } {
  const today = new Date();
  const from = new Date(today);
  if (preset === '12m') from.setFullYear(today.getFullYear(), today.getMonth() - 11, 1);
  else from.setDate(today.getDate() - (Number.parseInt(preset) - 1));
  return { from: iso(from), to: iso(today) };
}

/** Sales per period, best-selling products and categories (FR-17). The period lives in the URL. */
export function AdminReportsPage() {
  const { t } = useTranslation('admin');
  const [params, setParams] = useSearchParams();

  const fallback = presetRange('30d');
  const from = DATE.test(params.get('from') ?? '') ? params.get('from')! : fallback.from;
  const to = DATE.test(params.get('to') ?? '') ? params.get('to')! : fallback.to;
  const groupParam = params.get('groupBy') ?? '';
  const groupBy = (SALES_GROUPINGS as readonly string[]).includes(groupParam) ? (groupParam as SalesGrouping) : undefined;
  const activePreset = PRESETS.find((p) => {
    const r = presetRange(p);
    return r.from === from && r.to === to;
  });

  const update = (changes: Record<string, string | undefined>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );

  const query = { from, to, groupBy };
  const report = useQuery({
    queryKey: ['admin', 'reports', query],
    queryFn: () => adminApi.salesReport(query),
    placeholderData: keepPreviousData,
  });
  const data = report.data;
  const dayFormat = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium' });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-text-primary">{t('reports.title')}</h1>
          <p className="text-text-muted mt-1">{t('reports.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => void report.refetch()}
          disabled={report.isFetching}
          className="flex items-center gap-2 text-sm text-text-muted hover:text-primary disabled:opacity-60"
        >
          <RefreshCw className={cn('w-4 h-4', report.isFetching && 'animate-spin')} />
          <span className="hidden sm:inline">{t('dashboard.refresh')}</span>
        </button>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center gap-3">
          <div role="group" aria-label={t('reports.period')} className="flex bg-surface-subtle rounded-xl p-1 gap-1 w-fit">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={activePreset === p}
                onClick={() => update({ ...presetRange(p), groupBy: undefined })}
                className={cn(
                  'px-3 py-1.5 text-sm rounded-lg font-medium transition-colors',
                  activePreset === p ? 'bg-primary text-white shadow-sm' : 'text-text-muted hover:text-text-primary',
                )}
              >
                {t(`reports.presets.${p}`)}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-text-muted">
            {t('orders.from')}
            <Input type="date" value={from} max={to} onChange={(e) => e.target.value && update({ from: e.target.value })} className="w-40" />
          </label>
          <label className="flex items-center gap-2 text-sm text-text-muted">
            {t('orders.to')}
            <Input type="date" value={to} min={from} onChange={(e) => e.target.value && update({ to: e.target.value })} className="w-40" />
          </label>
          <label className="flex items-center gap-2 text-sm text-text-muted lg:ml-auto">
            {t('reports.groupBy')}
            <NativeSelect
              value={groupBy ?? data?.groupBy ?? ''}
              onChange={(e) => update({ groupBy: e.target.value })}
              className="w-36"
            >
              {SALES_GROUPINGS.map((g) => (
                <option key={g} value={g}>
                  {t(`reports.groupings.${g}`)}
                </option>
              ))}
            </NativeSelect>
          </label>
        </CardContent>
      </Card>

      <div className={cn('grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4', report.isPlaceholderData && 'opacity-60')}>
        <StatTile label={t('reports.revenue')} value={data && formatRSD(data.revenue)} note={t('reports.revenueNote')} />
        <StatTile
          label={t('reports.orders')}
          value={data && formatNumber(data.orders)}
          note={data && data.refunded > 0 ? t('reports.refundedNote', { amount: formatRSD(data.refunded) }) : undefined}
        />
        <StatTile label={t('reports.averageOrder')} value={data && formatRSD(data.averageOrderValue)} />
        <StatTile label={t('reports.unitsSold')} value={data && formatNumber(data.unitsSold)} note={t('reports.unitsNote')} />
      </div>

      <Card>
        <CardContent className="p-6">
          <h2 className="text-lg font-bold text-text-primary">{t(`reports.revenueByPeriod.${data?.groupBy ?? 'day'}`)}</h2>
          <p className="text-sm text-text-muted mb-4">
            {t('reports.revenueByPeriodNote', { from: dayFormat.format(parseDay(from)), to: dayFormat.format(parseDay(to)) })}
            {data?.groupBy === 'week' && ` ${t('reports.weeksStartMonday')}`}
          </p>
          {data ? (
            <div className={cn(report.isPlaceholderData && 'opacity-60')}>
              <RevenueChart points={toPoints(data)} periodLabel={t('reports.period')} />
            </div>
          ) : (
            <div className="h-72 bg-surface-subtle rounded-xl animate-pulse" />
          )}
        </CardContent>
      </Card>

      <div className={cn('grid grid-cols-1 xl:grid-cols-5 gap-6 items-start', report.isPlaceholderData && 'opacity-60')}>
        <Card className="xl:col-span-3">
          <CardContent className="p-6">
            <h2 className="text-lg font-bold text-text-primary">{t('reports.topProducts')}</h2>
            <p className="text-sm text-text-muted mb-4">{t('reports.topProductsNote')}</p>
            {!data ? (
              <div className="h-48 bg-surface-subtle rounded-xl animate-pulse" />
            ) : data.topProducts.length === 0 ? (
              <p className="text-text-muted text-sm">{t('reports.empty')}</p>
            ) : (
              <div className="overflow-x-auto -mx-2">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-text-muted border-b border-surface-border">
                      <th scope="col" className="font-medium px-2 py-2 w-8">#</th>
                      <th scope="col" className="font-medium px-2 py-2">{t('reports.product')}</th>
                      <th scope="col" className="font-medium px-2 py-2 text-right">{t('reports.units')}</th>
                      <th scope="col" className="font-medium px-2 py-2 text-right">{t('reports.revenue')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topProducts.map((p, i) => (
                      <tr key={p.productId} className="border-b border-surface-border last:border-0">
                        <td className="px-2 py-2.5 text-text-muted tabular-nums">{i + 1}</td>
                        <td className="px-2 py-2.5">
                          <Link to={`/admin/products/${p.productId}`} className="text-text-primary hover:text-primary line-clamp-1">
                            {p.name}
                          </Link>
                          <span className="text-xs text-text-muted font-mono">{p.sku}</span>
                        </td>
                        <td className="px-2 py-2.5 text-right tabular-nums text-text-secondary">{formatNumber(p.unitsSold)}</td>
                        <td className="px-2 py-2.5 text-right font-medium text-text-primary whitespace-nowrap">{formatRSD(p.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardContent className="p-6">
            <h2 className="text-lg font-bold text-text-primary">{t('reports.categories')}</h2>
            <p className="text-sm text-text-muted mb-4">{t('reports.categoriesNote')}</p>
            {!data ? (
              <div className="h-48 bg-surface-subtle rounded-xl animate-pulse" />
            ) : data.categories.length === 0 ? (
              <p className="text-text-muted text-sm">{t('reports.empty')}</p>
            ) : (
              <ul className="flex flex-col gap-4 text-sm">
                {data.categories.map((c) => (
                  <li key={c.name}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-text-primary font-medium">{c.name}</span>
                      <span className="text-text-primary whitespace-nowrap">{formatRSD(c.revenue)}</span>
                    </div>
                    <div
                      className="h-2 rounded-full bg-surface-subtle mt-1.5 overflow-hidden"
                      role="meter"
                      aria-label={c.name}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={c.share}
                    >
                      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(c.share, 1)}%` }} />
                    </div>
                    <div className="flex justify-between text-xs text-text-muted mt-1">
                      <span>
                        {t('reports.units')}: {formatNumber(c.unitsSold)}
                      </span>
                      <span>
                        {t('reports.share')}: {formatNumber(c.share)} %
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/** Bar labels: day and month names, or a week's first day; the tooltip shows the whole (clipped) period. */
function toPoints(data: SalesReportDto): RevenuePoint[] {
  const locale = getLocale();
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric' });
  const full = new Intl.DateTimeFormat(locale, { dateStyle: 'full' });
  const medium = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const month = new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit' });
  const monthLong = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });

  return data.periods.map((p) => {
    const start = parseDay(p.start);
    const end = parseDay(p.end);
    let short: string;
    let long: string;
    if (data.groupBy === 'month') {
      short = month.format(start);
      const whole = start.getDate() === 1 && new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1).getDate() === 1;
      long = whole ? monthLong.format(start) : medium.formatRange(start, end);
    } else if (data.groupBy === 'week') {
      short = day.format(start);
      long = p.start === p.end ? medium.format(start) : medium.formatRange(start, end);
    } else {
      short = day.format(start);
      long = full.format(start);
    }
    return { key: p.start, short, long, revenue: p.revenue, orders: p.orders };
  });
}
