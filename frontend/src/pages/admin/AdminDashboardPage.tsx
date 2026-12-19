import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { OrderStatusBadge } from '@/components/orders/OrderStatusBadge';
import { adminApi, type DailyRevenueDto } from '@/api/admin';
import { getLocale } from '@/i18n/config';
import { cn, formatNumber, formatRSD } from '@/lib/utils';

const DASHBOARD_KEY = ['admin', 'dashboard'];

/** Admin overview: last-30-days figures, daily revenue, newest orders and products running low. */
export function AdminDashboardPage() {
  const { t } = useTranslation('admin');
  const dashboard = useQuery({ queryKey: DASHBOARD_KEY, queryFn: adminApi.dashboard });
  const data = dashboard.data;
  const dateTime = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-text-primary">{t('dashboard.title')}</h1>
          <p className="text-text-muted mt-1">{t('dashboard.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => void dashboard.refetch()}
          disabled={dashboard.isFetching}
          className="flex items-center gap-2 text-sm text-text-muted hover:text-primary disabled:opacity-60"
        >
          <RefreshCw className={cn('w-4 h-4', dashboard.isFetching && 'animate-spin')} />
          <span className="hidden sm:inline">{t('dashboard.refresh')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatTile label={t('dashboard.revenue')} value={data && formatRSD(data.revenue)} note={t('dashboard.last30')} />
        <StatTile
          label={t('dashboard.paidOrders')}
          value={data && formatNumber(data.paidOrders)}
          note={data && t('dashboard.pendingPayments', { count: data.pendingPayments })}
        />
        <StatTile label={t('dashboard.averageOrder')} value={data && formatRSD(data.averageOrderValue)} note={t('dashboard.last30')} />
        <StatTile
          label={t('dashboard.toShip')}
          value={data && formatNumber(data.ordersToShip)}
          note={data && t('dashboard.customers', { count: data.customers })}
        />
      </div>

      <Card>
        <CardContent className="p-6">
          <h2 className="text-lg font-bold text-text-primary">{t('dashboard.revenueByDay')}</h2>
          <p className="text-sm text-text-muted mb-4">{t('dashboard.revenueByDayNote')}</p>
          {data ? <RevenueChart days={data.revenueByDay} /> : <div className="h-72 bg-surface-subtle rounded-xl animate-pulse" />}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <CardContent className="p-6">
            <h2 className="text-lg font-bold text-text-primary mb-4">{t('dashboard.recentOrders')}</h2>
            {!data ? (
              <div className="h-48 bg-surface-subtle rounded-xl animate-pulse" />
            ) : data.recentOrders.length === 0 ? (
              <p className="text-text-muted text-sm">{t('dashboard.noOrders')}</p>
            ) : (
              <div className="overflow-x-auto -mx-2">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-text-muted border-b border-surface-border">
                      <th className="font-medium px-2 py-2">{t('orders.number')}</th>
                      <th className="font-medium px-2 py-2">{t('orders.customer')}</th>
                      <th className="font-medium px-2 py-2">{t('orders.date')}</th>
                      <th className="font-medium px-2 py-2">{t('orders.status')}</th>
                      <th className="font-medium px-2 py-2 text-right">{t('orders.total')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentOrders.map((o) => (
                      <tr key={o.id} className="border-b border-surface-border last:border-0">
                        <td className="px-2 py-3 font-mono font-semibold">
                          <Link to={`/admin/orders/${o.id}`} className="hover:text-primary">
                            {o.number}
                          </Link>
                        </td>
                        <td className="px-2 py-3">
                          <div className="text-text-primary">{o.customerName}</div>
                          <div className="text-xs text-text-muted">{o.customerEmail}</div>
                        </td>
                        <td className="px-2 py-3 text-text-secondary whitespace-nowrap">{dateTime.format(new Date(o.createdAt))}</td>
                        <td className="px-2 py-3">
                          <OrderStatusBadge status={o.status} />
                        </td>
                        <td className="px-2 py-3 text-right font-medium whitespace-nowrap">{formatRSD(o.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <h2 className="text-lg font-bold text-text-primary mb-4 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-500" aria-hidden="true" /> {t('dashboard.lowStock')}
            </h2>
            {!data ? (
              <div className="h-48 bg-surface-subtle rounded-xl animate-pulse" />
            ) : data.lowStock.length === 0 ? (
              <p className="text-text-muted text-sm">{t('dashboard.stockOk')}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-surface-border text-sm">
                {data.lowStock.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <Link to={`/admin/products/${p.id}`} className="block text-text-primary truncate hover:text-primary">
                        {p.name}
                      </Link>
                      <div className="text-xs text-text-muted">{p.sku}</div>
                    </div>
                    <span className={cn('font-semibold whitespace-nowrap', p.stockQuantity === 0 ? 'text-red-600' : 'text-orange-600')}>
                      {t('dashboard.pieces', { count: p.stockQuantity })}
                    </span>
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

function StatTile({ label, value, note }: { label: string; value?: string; note?: ReactNode }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-sm text-text-muted">{label}</p>
        {value === undefined ? (
          <div className="h-8 w-2/3 bg-surface-subtle rounded animate-pulse mt-2" />
        ) : (
          <p className="text-2xl font-semibold text-text-primary mt-1">{value}</p>
        )}
        {note && <p className="text-xs text-text-muted mt-1">{note}</p>}
      </CardContent>
    </Card>
  );
}

/** Single series, so no legend: the heading says what is plotted. A table carries the same numbers. */
function RevenueChart({ days }: { days: DailyRevenueDto[] }) {
  const { t } = useTranslation('admin');
  const locale = getLocale();
  const short = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric' });
  const long = new Intl.DateTimeFormat(locale, { dateStyle: 'full' });
  const compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  // Parse yyyy-MM-dd as a local date so the label shows the same day
  const toDate = (iso: string) => new Date(`${iso}T12:00:00`);

  return (
    <>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={days} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="var(--color-surface-border)" />
            <XAxis
              dataKey="date"
              tickFormatter={(d: string) => short.format(toDate(d))}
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
              content={({ active, payload }) => (
                <RevenueTooltip active={active} day={payload?.[0]?.payload as DailyRevenueDto | undefined} format={(d) => long.format(toDate(d))} />
              )}
            />
            <Bar dataKey="revenue" fill="var(--color-primary)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-text-muted hover:text-primary w-fit">{t('dashboard.showTable')}</summary>
        <div className="max-h-64 overflow-y-auto mt-2">
          <table className="w-full">
            <thead>
              <tr className="text-left text-text-muted border-b border-surface-border">
                <th className="font-medium py-1.5">{t('orders.date')}</th>
                <th className="font-medium py-1.5 text-right">{t('dashboard.ordersColumn')}</th>
                <th className="font-medium py-1.5 text-right">{t('dashboard.revenue')}</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.date} className="border-b border-surface-border last:border-0">
                  <td className="py-1.5">{long.format(toDate(d.date))}</td>
                  <td className="py-1.5 text-right">{d.orders}</td>
                  <td className="py-1.5 text-right">{formatRSD(d.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

function RevenueTooltip({ active, day, format }: { active?: boolean; day?: DailyRevenueDto; format: (date: string) => string }) {
  const { t } = useTranslation('admin');
  if (!active || !day) return null;
  return (
    <div className="rounded-lg border border-surface-border bg-surface-card px-3 py-2 shadow-md text-sm">
      <p className="text-text-muted mb-1">{format(day.date)}</p>
      <p className="font-semibold text-text-primary">{formatRSD(day.revenue)}</p>
      <p className="text-text-secondary">{t('dashboard.ordersCount', { count: day.orders })}</p>
    </div>
  );
}
