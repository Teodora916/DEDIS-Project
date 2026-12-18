import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Check, ExternalLink, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ProductImage } from '@/components/shop/ProductImage';
import { OrderStatusBadge } from '@/components/orders/OrderStatusBadge';
import { ordersApi, type OrderDetailDto, type OrderStatus } from '@/api/orders';
import { getLocale } from '@/i18n/config';
import { cn, formatRSD } from '@/lib/utils';

/** Steps of an order that goes the normal way, shown as a progress line. */
const STEPS: OrderStatus[] = ['Paid', 'Processing', 'Shipped', 'Delivered'];

export function OrderDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { t } = useTranslation('orders');
  const order = useQuery({ queryKey: ['order', id], queryFn: () => ordersApi.get(id), retry: false });

  if (order.isPending) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 animate-pulse" aria-busy="true">
        <div className="h-8 w-48 bg-surface-subtle rounded-full mb-8" />
        <div className="h-64 bg-surface-subtle rounded-2xl" />
      </div>
    );
  }

  if (order.isError) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-24 text-center">
        <Package className="w-16 h-16 text-text-muted mx-auto mb-4" />
        <h1 className="text-2xl font-bold mb-2">{t('success.notFound')}</h1>
        <p className="text-text-muted mb-6">{t('success.notFoundText')}</p>
        <Link to="/orders">
          <Button leftIcon={<ArrowLeft className="w-4 h-4" />}>{t('detail.backToOrders')}</Button>
        </Link>
      </div>
    );
  }

  return <OrderDetail order={order.data} />;
}

function OrderDetail({ order }: { order: OrderDetailDto }) {
  const { t } = useTranslation('orders');
  const dateTime = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'long', timeStyle: 'short' });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      <Link to="/orders" className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-primary mb-4">
        <ArrowLeft className="w-3.5 h-3.5" /> {t('detail.backToOrders')}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-text-primary">{t('detail.title', { number: order.number })}</h1>
          <p className="text-text-muted mt-1">{t('detail.placed', { date: dateTime.format(new Date(order.createdAt)) })}</p>
        </div>
        <OrderStatusBadge status={order.status} className="text-sm px-3 py-1.5" />
      </div>

      {order.status === 'Pending' && <Note>{t('detail.pendingNote')}</Note>}
      {order.status === 'Cancelled' && <Note>{t('detail.cancelledNote')}</Note>}
      {order.status === 'Refunded' && <Note>{t('detail.refundedNote')}</Note>}
      {STEPS.includes(order.status) || order.status === 'Completed' ? <Progress status={order.status} /> : null}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2">
          <CardContent className="p-6">
            <h2 className="text-lg font-bold text-text-primary mb-4">{t('detail.items')}</h2>
            <ul className="divide-y divide-surface-border">
              {order.items.map((item) => (
                <li key={item.productId} className="flex items-center gap-4 py-3">
                  <div className="w-14 h-14 rounded-lg bg-surface-subtle p-1 shrink-0">
                    <ProductImage src={item.imageUrl} alt="" className="w-full h-full" />
                  </div>
                  <div className="flex-1 min-w-0">
                    {item.slug ? (
                      <Link to={`/shop/${item.slug}`} className="font-medium text-text-primary hover:text-primary line-clamp-1">
                        {item.name}
                      </Link>
                    ) : (
                      <span className="font-medium text-text-primary line-clamp-1">{item.name}</span>
                    )}
                    <p className="text-xs text-text-muted">
                      {item.sku} · {item.quantity} × {formatRSD(item.unitPrice)}
                    </p>
                  </div>
                  <span className="font-medium text-text-primary whitespace-nowrap">{formatRSD(item.totalPrice)}</span>
                </li>
              ))}
            </ul>

            <dl className="flex flex-col gap-2 text-sm border-t border-surface-border pt-4 mt-2">
              <div className="flex justify-between">
                <dt className="text-text-muted">{t('checkout.subtotal')}</dt>
                <dd>{formatRSD(order.subTotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">{t('checkout.shipping')}</dt>
                <dd>{order.shippingCost === 0 ? t('checkout.free') : formatRSD(order.shippingCost)}</dd>
              </div>
              <div className="flex justify-between text-lg font-bold text-text-primary border-t border-surface-border pt-3 mt-1">
                <dt>{t('checkout.total')}</dt>
                <dd className="text-primary">{formatRSD(order.totalAmount)}</dd>
              </div>
              <p className="text-xs text-text-muted text-right">{t('checkout.vatIncluded', { amount: formatRSD(order.vatIncluded) })}</p>
            </dl>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardContent className="p-6 text-sm">
              <h2 className="text-lg font-bold text-text-primary mb-3">{t('detail.delivery')}</h2>
              <address className="not-italic text-text-secondary leading-relaxed">
                {order.shippingFirstName} {order.shippingLastName}
                <br />
                {order.shippingAddress}
                <br />
                {order.shippingPostalCode} {order.shippingCity}
                <br />
                {order.shippingPhone}
              </address>
              {order.notes && (
                <p className="mt-3 text-text-muted whitespace-pre-line">
                  <span className="font-medium text-text-secondary">{t('detail.notes')}: </span>
                  {order.notes}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 text-sm">
              <h2 className="text-lg font-bold text-text-primary mb-3">{t('detail.payment')}</h2>
              {order.payment ? (
                <div className="flex flex-col gap-2 text-text-secondary">
                  <p>{t('detail.paidAt', { date: dateTime.format(new Date(order.payment.paidAt)) })}</p>
                  <p>{t('detail.paidWith')}</p>
                  {order.payment.refundedAmount !== null && order.payment.refundedAt && (
                    <p className="text-text-primary font-medium">
                      {t('detail.refunded', {
                        amount: formatRSD(order.payment.refundedAmount),
                        date: dateTime.format(new Date(order.payment.refundedAt)),
                      })}
                    </p>
                  )}
                  {order.payment.receiptUrl && (
                    <a
                      href={order.payment.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-primary hover:underline font-medium"
                    >
                      {t('detail.receipt')} <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ) : (
                <p className="text-text-muted">{t('detail.notPaid')}</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Progress({ status }: { status: OrderStatus }) {
  const { t } = useTranslation('orders');
  // Completed is past the last step
  const reached = status === 'Completed' ? STEPS.length - 1 : STEPS.indexOf(status);
  return (
    <ol className="flex items-start mb-8" aria-label={t('detail.progress')}>
      {STEPS.map((step, i) => {
        const done = i <= reached;
        return (
          <li key={step} className="flex-1 flex flex-col items-center text-center relative">
            {i > 0 && (
              <span
                className={cn('absolute top-4 right-1/2 w-full h-0.5 -z-10', i <= reached ? 'bg-accent' : 'bg-surface-border')}
                aria-hidden="true"
              />
            )}
            <span
              className={cn(
                'w-8 h-8 rounded-full flex items-center justify-center border-2 bg-surface-card',
                done ? 'border-accent bg-accent text-white' : 'border-surface-border text-text-muted',
              )}
            >
              {done ? <Check className="w-4 h-4" /> : i + 1}
            </span>
            <span className={cn('text-xs mt-2', done ? 'text-text-primary font-medium' : 'text-text-muted')}>
              {t(`status.${step}`)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <div className="p-4 rounded-xl border border-surface-border bg-surface-subtle text-sm text-text-secondary mb-6">{children}</div>;
}
