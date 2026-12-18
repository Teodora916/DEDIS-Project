import { useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Pagination } from '@/components/shared/Pagination';
import { OrderStatusBadge } from '@/components/orders/OrderStatusBadge';
import { ordersApi } from '@/api/orders';
import { getLocale } from '@/i18n/config';
import { formatRSD } from '@/lib/utils';

/** The logged-in user's orders, newest first. */
export function OrdersPage() {
  const { t } = useTranslation('orders');
  const [page, setPage] = useState(1);
  const orders = useQuery({
    queryKey: ['orders', page],
    queryFn: () => ordersApi.getMine(page),
    placeholderData: keepPreviousData,
  });
  const date = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'long' });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      <h1 className="text-3xl font-display font-bold text-text-primary mb-8 flex items-center gap-3">
        <Package className="w-8 h-8 text-primary" /> {t('history.title')}
      </h1>

      {!orders.data ? (
        <div className="flex flex-col gap-4 animate-pulse" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 bg-surface-subtle rounded-2xl" />
          ))}
        </div>
      ) : orders.data.items.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Package className="w-16 h-16 text-text-muted mx-auto mb-4" />
            <h2 className="text-xl font-bold text-text-primary mb-2">{t('history.emptyTitle')}</h2>
            <p className="text-text-muted mb-6">{t('history.emptyText')}</p>
            <Link to="/shop">
              <Button>{t('checkout.toShop')}</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          <ul className={`flex flex-col gap-4 transition-opacity ${orders.isPlaceholderData ? 'opacity-60' : ''}`}>
            {orders.data.items.map((order) => (
              <li key={order.id}>
                <Link to={`/orders/${order.id}`} className="block group">
                  <Card className="group-hover:shadow-md transition-shadow">
                    <CardContent className="p-5 flex items-center gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-3 mb-1.5">
                          <span className="font-mono font-semibold text-text-primary">{order.number}</span>
                          <OrderStatusBadge status={order.status} />
                        </div>
                        <p className="text-sm text-text-muted">
                          {date.format(new Date(order.createdAt))} · {t('history.items', { count: order.itemCount })}
                        </p>
                      </div>
                      <span className="font-bold text-lg text-primary whitespace-nowrap">{formatRSD(order.totalAmount)}</span>
                      <ChevronRight className="w-5 h-5 text-text-muted group-hover:text-primary transition-colors" />
                    </CardContent>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination page={orders.data.page} totalPages={orders.data.totalPages} onPageChange={setPage} className="mt-8" />
        </>
      )}
    </div>
  );
}
