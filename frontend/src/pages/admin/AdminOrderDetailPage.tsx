import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ArrowLeft, Check, ExternalLink, Info, Mail, ReceiptText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ProductImage } from '@/components/shop/ProductImage';
import { OrderStatusBadge } from '@/components/orders/OrderStatusBadge';
import { AdminDialog } from '@/components/admin/AdminDialog';
import { adminApi, type AdminOrderDetailDto } from '@/api/admin';
import type { OrderStatus } from '@/api/orders';
import { getLocale } from '@/i18n/config';
import { cn, formatRSD } from '@/lib/utils';

/** Workflow of a paid order; the admin moves it forward, Stripe owns Paid and Refunded (NFR-04). */
const STEPS: OrderStatus[] = ['Paid', 'Processing', 'Shipped', 'Delivered', 'Completed'];

export function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation('admin');
  const order = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => adminApi.order(id!), retry: false });

  const back = (
    <Link to="/admin/orders" className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-primary">
      <ArrowLeft className="w-3.5 h-3.5" /> {t('orders.detail.back')}
    </Link>
  );

  if (order.isError) {
    return (
      <div className="flex flex-col gap-6">
        {back}
        <Card>
          <CardContent className="p-12 text-center text-text-muted">{t('orders.detail.notFound')}</CardContent>
        </Card>
      </div>
    );
  }
  if (!order.data) {
    return (
      <div className="flex flex-col gap-6">
        {back}
        <div className="h-96 rounded-2xl bg-surface-subtle animate-pulse" />
      </div>
    );
  }
  return <OrderView order={order.data} back={back} />;
}

function OrderView({ order, back }: { order: AdminOrderDetailDto; back: ReactNode }) {
  const { t } = useTranslation('admin');
  const { t: to } = useTranslation('orders');
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState<OrderStatus | null>(null);
  const dateTime = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'long', timeStyle: 'short' });

  const update = useMutation({
    mutationFn: (status: OrderStatus) => adminApi.updateOrderStatus(order.id, status),
    onSuccess: (saved) => {
      queryClient.setQueryData(['admin', 'order', saved.id], saved);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      toast.success(t('orders.detail.updated', { number: saved.number, status: to(`status.${saved.status}`) }));
      setConfirming(null);
    },
  });

  return (
    <div className="flex flex-col gap-6">
      {back}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-text-primary">{t('orders.detail.title', { number: order.number })}</h1>
          <p className="text-text-muted mt-1">{t('orders.detail.placed', { date: dateTime.format(new Date(order.createdAt)) })}</p>
        </div>
        <OrderStatusBadge status={order.status} className="text-sm px-3 py-1.5" />
      </div>

      <Card>
        <CardContent className="p-6">
          <h2 className="text-lg font-bold text-text-primary">{t('orders.detail.fulfilment')}</h2>
          <p className="text-sm text-text-muted mb-5">{t('orders.detail.fulfilmentNote')}</p>
          {STEPS.includes(order.status) && <Steps status={order.status} />}
          {order.nextStatuses.length > 0 ? (
            <div className="flex flex-wrap gap-2 mt-5">
              {order.nextStatuses.map((s, i) => (
                <Button key={s} variant={i === 0 ? 'primary' : 'secondary'} size="sm" onClick={() => setConfirming(s)}>
                  {t('orders.detail.markAs', { status: to(`status.${s}`) })}
                </Button>
              ))}
            </div>
          ) : (
            <p className="flex items-start gap-2 text-sm text-text-secondary rounded-xl bg-surface-subtle p-3 mt-2">
              <Info className="w-4 h-4 mt-0.5 shrink-0" />
              {order.status === 'Pending' || order.status === 'Cancelled' || order.status === 'Refunded' || order.status === 'Completed'
                ? t(`orders.detail.waiting.${order.status}`)
                : null}
            </p>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <Card className="xl:col-span-2">
          <CardContent className="p-6">
            <h2 className="text-lg font-bold text-text-primary mb-4">{t('orders.detail.items')}</h2>
            <ul className="divide-y divide-surface-border">
              {order.items.map((item) => (
                <li key={item.productId} className="flex items-center gap-4 py-3">
                  <div className="w-12 h-12 rounded-lg bg-surface-subtle p-1 shrink-0">
                    <ProductImage src={item.imageUrl} alt="" className="w-full h-full" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <Link to={`/admin/products/${item.productId}`} className="font-medium text-text-primary hover:text-primary line-clamp-1">
                      {item.name}
                    </Link>
                    <p className="text-xs text-text-muted">
                      <span className="font-mono">{item.sku}</span> · {item.quantity} × {formatRSD(item.unitPrice)}
                    </p>
                  </div>
                  <span className="font-medium text-text-primary whitespace-nowrap">{formatRSD(item.totalPrice)}</span>
                </li>
              ))}
            </ul>
            <dl className="flex flex-col gap-2 text-sm border-t border-surface-border pt-4 mt-2">
              <Row label={to('checkout.subtotal')} value={formatRSD(order.subTotal)} />
              <Row label={to('checkout.shipping')} value={order.shippingCost === 0 ? to('checkout.free') : formatRSD(order.shippingCost)} />
              <div className="flex justify-between text-lg font-bold text-text-primary border-t border-surface-border pt-3 mt-1">
                <dt>{to('checkout.total')}</dt>
                <dd className="text-primary">{formatRSD(order.totalAmount)}</dd>
              </div>
              <p className="text-xs text-text-muted text-right">{to('checkout.vatIncluded', { amount: formatRSD(order.vatIncluded) })}</p>
            </dl>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardContent className="p-6 text-sm">
              <h2 className="text-lg font-bold text-text-primary mb-3">{t('orders.detail.customer')}</h2>
              <p className="text-text-primary font-medium">{order.customerName}</p>
              <a href={`mailto:${order.customerEmail}`} className="inline-flex items-center gap-1.5 text-primary hover:underline break-all">
                <Mail className="w-3.5 h-3.5 shrink-0" />
                {order.customerEmail}
              </a>
              <h3 className="font-semibold text-text-primary mt-5 mb-1">{t('orders.detail.delivery')}</h3>
              <address className="not-italic text-text-secondary leading-relaxed">
                {order.shippingFirstName} {order.shippingLastName}
                <br />
                {order.shippingAddress}
                <br />
                {order.shippingPostalCode} {order.shippingCity}, {order.shippingCountry}
                <br />
                {order.shippingPhone}
              </address>
              {order.notes && (
                <>
                  <h3 className="font-semibold text-text-primary mt-5 mb-1">{t('orders.detail.notes')}</h3>
                  <p className="text-text-secondary whitespace-pre-line">{order.notes}</p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 text-sm">
              <h2 className="text-lg font-bold text-text-primary mb-3">{t('orders.detail.payment')}</h2>
              {order.payment ? (
                <div className="flex flex-col gap-1.5 text-text-secondary">
                  <p>{t('orders.detail.paidAt', { date: dateTime.format(new Date(order.payment.paidAt)) })}</p>
                  <p>{t('orders.detail.amount', { amount: formatRSD(order.payment.amount) })}</p>
                  {order.payment.refundedAmount !== null && order.payment.refundedAt && (
                    <p className="text-text-primary font-medium">
                      {t('orders.detail.refunded', {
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
                      <ReceiptText className="w-3.5 h-3.5" /> {t('orders.detail.receipt')} <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ) : (
                <p className="text-text-muted">{t('orders.detail.notPaid')}</p>
              )}
              {(order.stripeSessionId || order.stripePaymentIntentId) && (
                <dl className="mt-4 pt-4 border-t border-surface-border flex flex-col gap-2 text-xs">
                  <dt className="font-semibold text-text-secondary">{t('orders.detail.stripeIds')}</dt>
                  {order.stripeSessionId && <StripeId label={t('orders.detail.session')} value={order.stripeSessionId} />}
                  {order.stripePaymentIntentId && <StripeId label={t('orders.detail.paymentIntent')} value={order.stripePaymentIntentId} />}
                </dl>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <AdminDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={confirming ? t('orders.detail.confirmTitle', { status: to(`status.${confirming}`) }) : ''}
        description={t('orders.detail.confirmText', { email: order.customerEmail })}
      >
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirming(null)}>
            {t('common.cancel')}
          </Button>
          <Button className="flex-1" isLoading={update.isPending} onClick={() => confirming && update.mutate(confirming)}>
            {confirming && t('orders.detail.confirm', { status: to(`status.${confirming}`) })}
          </Button>
        </div>
      </AdminDialog>
    </div>
  );
}

function Steps({ status }: { status: OrderStatus }) {
  const { t } = useTranslation('orders');
  const reached = STEPS.indexOf(status);
  return (
    <ol className="flex items-start" aria-label={t('detail.progress')}>
      {STEPS.map((step, i) => {
        const done = i <= reached;
        return (
          <li key={step} className="flex-1 flex flex-col items-center text-center relative" aria-current={i === reached ? 'step' : undefined}>
            {i > 0 && (
              <span
                className={cn('absolute top-4 right-1/2 w-full h-0.5', done ? 'bg-accent' : 'bg-surface-border')}
                aria-hidden="true"
              />
            )}
            <span
              className={cn(
                'relative w-8 h-8 rounded-full flex items-center justify-center border-2',
                done ? 'border-accent bg-accent text-white' : 'border-surface-border bg-surface-card text-text-muted',
              )}
            >
              {done ? <Check className="w-4 h-4" /> : i + 1}
            </span>
            <span className={cn('text-xs mt-2', done ? 'text-text-primary font-medium' : 'text-text-muted')}>{t(`status.${step}`)}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-text-muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function StripeId({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-text-muted">{label}</span>
      <code className="font-mono text-text-secondary break-all">{value}</code>
    </div>
  );
}
