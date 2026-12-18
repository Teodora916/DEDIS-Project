import { useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Clock, Loader2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ordersApi, type OrderDetailDto } from '@/api/orders';
import { useAuthStore } from '@/stores/authStore';
import { useCartStore } from '@/stores/cartStore';
import { formatRSD } from '@/lib/utils';

/** How long to keep asking for the webhook's confirmation before saying it takes longer than usual. */
const CONFIRM_TIMEOUT_MS = 60_000;
const POLL_MS = 2_000;

/**
 * Stripe sends the customer here after paying. Coming back is not proof of payment: the page waits until
 * the verified webhook has marked the order as paid (NFR-04).
 */
export function CheckoutSuccessPage() {
  const { t } = useTranslation('orders');
  const [params] = useSearchParams();
  const orderId = params.get('order') ?? '';
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const queryClient = useQueryClient();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setTimedOut(true), CONFIRM_TIMEOUT_MS);
    return () => window.clearTimeout(id);
  }, []);

  const order = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => ordersApi.get(orderId),
    enabled: orderId !== '',
    retry: false,
    refetchInterval: (query) => (query.state.data?.status === 'Pending' && !timedOut ? POLL_MS : false),
  });

  const status = order.data?.status;
  const paid = status !== undefined && status !== 'Pending' && status !== 'Cancelled';

  // The webhook empties the server cart once the payment is confirmed: mirror that in the browser
  useEffect(() => {
    if (!paid || !userId) return;
    void useCartStore.getState().syncWithServer(userId);
    void queryClient.invalidateQueries({ queryKey: ['cart'] });
  }, [paid, userId, queryClient]);

  if (!orderId || order.isError) {
    return (
      <State icon={<XCircle className="w-16 h-16 text-red-500" />} title={t('success.notFound')} text={t('success.notFoundText')} />
    );
  }

  if (!order.data) {
    return <State icon={<Loader2 className="w-16 h-16 text-primary animate-spin" />} title={t('success.loading')} />;
  }

  if (status === 'Cancelled') {
    return (
      <State icon={<XCircle className="w-16 h-16 text-red-500" />} title={t('success.cancelledTitle')} text={t('success.cancelledText')}>
        <Link to="/cart">
          <Button>{t('success.backToCart')}</Button>
        </Link>
      </State>
    );
  }

  if (!paid) {
    return (
      <State
        icon={
          timedOut ? <Clock className="w-16 h-16 text-orange-500" /> : <Loader2 className="w-16 h-16 text-primary animate-spin" />
        }
        title={timedOut ? t('success.slowTitle') : t('success.waitingTitle')}
        text={timedOut ? t('success.slowText') : t('success.waitingText')}
      >
        <p className="text-sm text-text-muted">{t('success.orderNumber', { number: order.data.number })}</p>
      </State>
    );
  }

  return (
    <State
      icon={<CheckCircle2 className="w-16 h-16 text-accent" />}
      title={t('success.paidTitle')}
      text={t('success.paidText', { number: order.data.number })}
    >
      <OrderSummary order={order.data} />
      <div className="flex flex-wrap justify-center gap-3">
        <Link to={`/orders/${order.data.id}`}>
          <Button>{t('success.viewOrder')}</Button>
        </Link>
        <Link to="/shop">
          <Button variant="secondary">{t('success.continueShopping')}</Button>
        </Link>
      </div>
    </State>
  );
}

function OrderSummary({ order }: { order: OrderDetailDto }) {
  const { t } = useTranslation('orders');
  return (
    <Card className="w-full text-left">
      <CardContent className="p-6">
        <ul className="flex flex-col gap-2 text-sm mb-4">
          {order.items.map((item) => (
            <li key={item.productId} className="flex justify-between gap-4">
              <span className="text-text-secondary">
                {item.quantity} × {item.name}
              </span>
              <span className="font-medium text-text-primary whitespace-nowrap">{formatRSD(item.totalPrice)}</span>
            </li>
          ))}
        </ul>
        <div className="flex justify-between font-bold text-text-primary border-t border-surface-border pt-3">
          <span>{t('checkout.total')}</span>
          <span className="text-primary">{formatRSD(order.totalAmount)}</span>
        </div>
        <p className="text-sm text-text-muted mt-4">
          {t('success.deliverTo', {
            name: `${order.shippingFirstName} ${order.shippingLastName}`,
            address: `${order.shippingAddress}, ${order.shippingPostalCode} ${order.shippingCity}`,
          })}
        </p>
      </CardContent>
    </Card>
  );
}

function State({ icon, title, text, children }: { icon: ReactNode; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="max-w-xl mx-auto px-4 py-16 flex flex-col items-center text-center gap-4">
      {icon}
      <h1 className="text-3xl font-display font-bold text-text-primary">{title}</h1>
      {text && <p className="text-text-muted">{text}</p>}
      {children}
    </div>
  );
}
