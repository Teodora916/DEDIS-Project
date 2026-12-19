import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Receipt, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/shared/Pagination';
import { NativeSelect } from '@/components/admin/fields';
import { OrderStatusBadge } from '@/components/orders/OrderStatusBadge';
import { adminApi } from '@/api/admin';
import { ORDER_STATUSES, type OrderStatus } from '@/api/orders';
import { getLocale } from '@/i18n/config';
import { cn, formatNumber, formatRSD } from '@/lib/utils';

const PAGE_SIZE = 20;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** All customers' orders (FR-15). Filters live in the URL. */
export function AdminOrdersPage() {
  const { t } = useTranslation('admin');
  const { t: to } = useTranslation('orders');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const page = Math.max(1, Number(params.get('page')) || 1);
  const search = params.get('search') ?? '';
  const statusParam = params.get('status') ?? '';
  const status = (ORDER_STATUSES as readonly string[]).includes(statusParam) ? (statusParam as OrderStatus) : undefined;
  const from = DATE.test(params.get('from') ?? '') ? params.get('from')! : '';
  const until = DATE.test(params.get('to') ?? '') ? params.get('to')! : '';
  const [searchText, setSearchText] = useState(search);

  const setFilter = (key: string, value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'page') next.delete('page');
        return next;
      },
      { replace: key !== 'page' },
    );

  useEffect(() => {
    if (searchText.trim() === search) return;
    const timer = setTimeout(() => setFilter('search', searchText.trim()), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setFilter is recreated on every render
  }, [searchText, search]);

  const query = { page, pageSize: PAGE_SIZE, search, status, from: from || undefined, to: until || undefined };
  const orders = useQuery({
    queryKey: ['admin', 'orders', query],
    queryFn: () => adminApi.orders(query),
    placeholderData: keepPreviousData,
  });
  const data = orders.data;
  const dateTime = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });
  const filtered = !!(search || status || from || until);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-display font-bold text-text-primary">{t('orders.title')}</h1>
        <p className="text-text-muted mt-1">{t('orders.subtitle')}</p>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-end gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" aria-hidden="true" />
            <Input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t('orders.search')}
              aria-label={t('orders.search')}
              className="pl-9"
            />
          </div>
          <NativeSelect
            value={status ?? ''}
            onChange={(e) => setFilter('status', e.target.value)}
            aria-label={t('orders.status')}
            className="lg:w-72"
          >
            <option value="">{t('orders.allStatuses')}</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {to(`status.${s}`)}
              </option>
            ))}
          </NativeSelect>
          <label className="flex items-center gap-2 text-sm text-text-muted">
            {t('orders.from')}
            <Input type="date" value={from} max={until || undefined} onChange={(e) => setFilter('from', e.target.value)} className="w-40" />
          </label>
          <label className="flex items-center gap-2 text-sm text-text-muted">
            {t('orders.to')}
            <Input type="date" value={until} min={from || undefined} onChange={(e) => setFilter('to', e.target.value)} className="w-40" />
          </label>
          {filtered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchText('');
                setParams({}, { replace: true });
              }}
            >
              <X className="w-4 h-4 mr-1" />
              {t('orders.clear')}
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="px-6 py-3 border-b border-surface-border text-sm text-text-muted" aria-live="polite">
            {data ? t('orders.count', { count: data.totalCount }) : t('common.loading')}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-text-muted border-b border-surface-border">
                  <th scope="col" className="px-6 py-3 font-medium">{t('orders.number')}</th>
                  <th scope="col" className="px-3 py-3 font-medium">{t('orders.customer')}</th>
                  <th scope="col" className="px-3 py-3 font-medium hidden md:table-cell">{t('orders.date')}</th>
                  <th scope="col" className="px-3 py-3 font-medium">{t('orders.status')}</th>
                  <th scope="col" className="px-3 py-3 font-medium text-right hidden sm:table-cell">{t('orders.items')}</th>
                  <th scope="col" className="px-6 py-3 font-medium text-right">{t('orders.total')}</th>
                </tr>
              </thead>
              <tbody className={cn(orders.isPlaceholderData && 'opacity-60')}>
                {!data &&
                  Array.from({ length: 6 }, (_, i) => (
                    <tr key={i} className="border-b border-surface-border">
                      <td colSpan={6} className="px-6 py-4">
                        <div className="h-8 bg-surface-subtle rounded-lg animate-pulse" />
                      </td>
                    </tr>
                  ))}
                {data?.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-text-muted">
                      <Receipt className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      {t('orders.empty')}
                    </td>
                  </tr>
                )}
                {data?.items.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => navigate(`/admin/orders/${o.id}`)}
                    className="border-b border-surface-border last:border-0 cursor-pointer hover:bg-surface-subtle/60"
                  >
                    <td className="px-6 py-3">
                      <Link
                        to={`/admin/orders/${o.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-mono font-semibold text-text-primary hover:text-primary"
                        aria-label={t('orders.open', { number: o.number })}
                      >
                        {o.number}
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <div className="text-text-primary">{o.customerName}</div>
                      <div className="text-xs text-text-muted">{o.customerEmail}</div>
                    </td>
                    <td className="px-3 py-3 text-text-secondary whitespace-nowrap hidden md:table-cell">
                      {dateTime.format(new Date(o.createdAt))}
                    </td>
                    <td className="px-3 py-3">
                      <OrderStatusBadge status={o.status} />
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-text-secondary hidden sm:table-cell">{formatNumber(o.itemCount)}</td>
                    <td className="px-6 py-3 text-right font-semibold text-text-primary whitespace-nowrap">{formatRSD(o.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {data && <Pagination page={page} totalPages={data.totalPages} onPageChange={(p) => setFilter('page', String(p))} />}
    </div>
  );
}
