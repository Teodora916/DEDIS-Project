import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { OrderStatusBadge } from '@/components/orders/OrderStatusBadge';
import { StatTile } from '@/components/admin/StatTile';
import { RevenueChart } from '@/components/admin/RevenueChart';
import { adminApi } from '@/api/admin';
import { getLocale } from '@/i18n/config';
import { cn, formatNumber, formatRSD, parseDay } from '@/lib/utils';

const DASHBOARD_KEY = ['admin', 'dashboard'];

/** Admin overview: last-30-days figures, daily revenue, newest orders and products running low. */
export function AdminDashboardPage() {
  const { t } = useTranslation('admin');
  const dashboard = useQuery({ queryKey: DASHBOARD_KEY, queryFn: adminApi.dashboard });
  const data = dashboard.data;
  const dateTime = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });
  const shortDay = new Intl.DateTimeFormat(getLocale(), { day: 'numeric', month: 'numeric' });
  const longDay = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'full' });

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
          {data ? (
            <RevenueChart
              periodLabel={t('orders.date')}
              points={data.revenueByDay.map((d) => ({
                key: d.date,
                short: shortDay.format(parseDay(d.date)),
                long: longDay.format(parseDay(d.date)),
                revenue: d.revenue,
                orders: d.orders,
              }))}
            />
          ) : <div className="h-72 bg-surface-subtle rounded-xl animate-pulse" />}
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
