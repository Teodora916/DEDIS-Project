import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CreditCard, ExternalLink, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/shared/Pagination';
import { NativeSelect } from '@/components/admin/fields';
import { StatTile } from '@/components/admin/StatTile';
import { adminApi, PAYMENT_STATES, type PaymentState } from '@/api/admin';
import { getLocale } from '@/i18n/config';
import { cn, formatNumber, formatRSD } from '@/lib/utils';

const PAGE_SIZE = 20;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const STATE_STYLE: Record<PaymentState, string> = {
  Paid: 'bg-accent/10 text-accent',
  PartiallyRefunded: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  Refunded: 'bg-surface-subtle text-text-secondary',
};

/** Stripe payments and their refunds (FR-16). Filters live in the URL; refunds are made on the order page. */
export function AdminPaymentsPage() {
  const { t } = useTranslation('admin');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const page = Math.max(1, Number(params.get('page')) || 1);
  const search = params.get('search') ?? '';
  const stateParam = params.get('state') ?? '';
  const state = (PAYMENT_STATES as readonly string[]).includes(stateParam) ? (stateParam as PaymentState) : undefined;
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

  const query = { page, pageSize: PAGE_SIZE, search, state, from: from || undefined, to: until || undefined };
  const payments = useQuery({
    queryKey: ['admin', 'payments', query],
    queryFn: () => adminApi.payments(query),
    placeholderData: keepPreviousData,
  });
  const data = payments.data;
  const rows = data?.payments;
  const dateTime = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });
  const filtered = !!(search || state || from || until);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-display font-bold text-text-primary">{t('payments.title')}</h1>
        <p className="text-text-muted mt-1">{t('payments.subtitle')}</p>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-end gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" aria-hidden="true" />
            <Input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t('payments.search')}
              aria-label={t('payments.search')}
              className="pl-9"
            />
          </div>
          <NativeSelect
            value={state ?? ''}
            onChange={(e) => setFilter('state', e.target.value)}
            aria-label={t('payments.columns.state')}
            className="lg:w-56"
          >
            <option value="">{t('payments.allStates')}</option>
            {PAYMENT_STATES.map((s) => (
              <option key={s} value={s}>
                {t(`payments.states.${s}`)}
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

      <section aria-label={t('payments.totalsNote')}>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          <StatTile label={t('payments.totals.count')} value={data && formatNumber(data.count)} />
          <StatTile label={t('payments.totals.gross')} value={data && formatRSD(data.grossAmount)} />
          <StatTile label={t('payments.totals.refunded')} value={data && formatRSD(data.refundedAmount)} />
          <StatTile label={t('payments.totals.net')} value={data && formatRSD(data.netAmount)} />
        </div>
        <p className="text-xs text-text-muted mt-2">{t('payments.totalsNote')}</p>
      </section>

      <Card>
        <CardContent className="p-0">
          <div className="px-6 py-3 border-b border-surface-border text-sm text-text-muted" aria-live="polite">
            {rows ? t('payments.count', { count: rows.totalCount }) : t('common.loading')}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-text-muted border-b border-surface-border">
                  <th scope="col" className="px-6 py-3 font-medium">{t('payments.columns.order')}</th>
                  <th scope="col" className="px-3 py-3 font-medium">{t('payments.columns.customer')}</th>
                  <th scope="col" className="px-3 py-3 font-medium hidden md:table-cell">{t('payments.columns.paidAt')}</th>
                  <th scope="col" className="px-3 py-3 font-medium">{t('payments.columns.state')}</th>
                  <th scope="col" className="px-3 py-3 font-medium text-right hidden sm:table-cell">{t('payments.columns.amount')}</th>
                  <th scope="col" className="px-3 py-3 font-medium text-right hidden lg:table-cell">{t('payments.columns.refunded')}</th>
                  <th scope="col" className="px-6 py-3 font-medium text-right">{t('payments.columns.net')}</th>
                </tr>
              </thead>
              <tbody className={cn(payments.isPlaceholderData && 'opacity-60')}>
                {!rows &&
                  Array.from({ length: 6 }, (_, i) => (
                    <tr key={i} className="border-b border-surface-border">
                      <td colSpan={7} className="px-6 py-4">
                        <div className="h-8 bg-surface-subtle rounded-lg animate-pulse" />
                      </td>
                    </tr>
                  ))}
                {rows?.items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-text-muted">
                      <CreditCard className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      {t('payments.empty')}
                    </td>
                  </tr>
                )}
                {rows?.items.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => navigate(`/admin/orders/${p.orderId}`)}
                    className="border-b border-surface-border last:border-0 cursor-pointer hover:bg-surface-subtle/60"
                  >
                    <td className="px-6 py-3">
                      <Link
                        to={`/admin/orders/${p.orderId}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-mono font-semibold text-text-primary hover:text-primary"
                        aria-label={t('orders.open', { number: p.orderNumber })}
                      >
                        {p.orderNumber}
                      </Link>
                      {p.receiptUrl && (
                        <a
                          href={p.receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-1 text-xs text-text-muted hover:text-primary mt-0.5"
                        >
                          {t('payments.receipt')} <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="text-text-primary">{p.customerName}</div>
                      <div className="text-xs text-text-muted">{p.customerEmail}</div>
                    </td>
                    <td className="px-3 py-3 text-text-secondary whitespace-nowrap hidden md:table-cell">
                      {dateTime.format(new Date(p.paidAt))}
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn('inline-flex px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap', STATE_STYLE[p.state])}>
                        {t(`payments.states.${p.state}`)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right text-text-secondary whitespace-nowrap hidden sm:table-cell">{formatRSD(p.amount)}</td>
                    <td className="px-3 py-3 text-right text-text-secondary whitespace-nowrap hidden lg:table-cell">
                      {p.refundedAmount > 0 ? formatRSD(p.refundedAmount) : '—'}
                    </td>
                    <td className="px-6 py-3 text-right font-semibold text-text-primary whitespace-nowrap">{formatRSD(p.netAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {rows && <Pagination page={page} totalPages={rows.totalPages} onPageChange={(p) => setFilter('page', String(p))} />}
    </div>
  );
}
