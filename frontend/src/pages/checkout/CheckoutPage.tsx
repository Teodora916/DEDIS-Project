import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ArrowLeft, CreditCard, Info, Lock, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ProductImage } from '@/components/shop/ProductImage';
import { cartApi } from '@/api/cart';
import { ordersApi } from '@/api/orders';
import { useAuthStore } from '@/stores/authStore';
import { formatRSD } from '@/lib/utils';
import { checkoutSchema, type CheckoutFormValues, type CheckoutValidationKey } from './validation';

/**
 * Checkout: delivery details and a summary of the server cart. Paying opens the Stripe-hosted page (test mode);
 * the order is marked paid only when Stripe's webhook confirms the payment.
 */
export function CheckoutPage() {
  const { t } = useTranslation('orders');
  const [params] = useSearchParams();
  const user = useAuthStore((s) => s.user);

  // Always fresh: prices and stock may have changed since the cart page
  const cart = useQuery({ queryKey: ['cart', 'checkout'], queryFn: cartApi.get, staleTime: 0 });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { shippingFirstName: user?.firstName ?? '', shippingLastName: user?.lastName ?? '' },
  });

  const pay = useMutation({
    mutationFn: ordersApi.checkout,
    // Leave the app for Stripe's payment page
    onSuccess: (session) => window.location.assign(session.sessionUrl),
    // A stock problem shows up in the refreshed summary
    onError: () => void cart.refetch(),
  });

  const data = cart.data;

  if (data && data.items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 flex flex-col items-center text-center">
        <div className="w-24 h-24 bg-surface-subtle rounded-full flex items-center justify-center mb-6">
          <ShoppingBag className="w-10 h-10 text-text-muted" />
        </div>
        <h1 className="text-3xl font-display font-bold text-text-primary mb-4">{t('checkout.emptyTitle')}</h1>
        <p className="text-text-muted mb-8">{t('checkout.emptyText')}</p>
        <Link to="/shop">
          <Button size="lg" leftIcon={<ArrowLeft className="w-4 h-4" />}>
            {t('checkout.toShop')}
          </Button>
        </Link>
      </div>
    );
  }

  const fieldError = (message?: string) =>
    message ? <p className="text-red-500 text-xs mt-1">{t(message as CheckoutValidationKey)}</p> : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      <Link to="/cart" className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-primary mb-4">
        <ArrowLeft className="w-3.5 h-3.5" /> {t('checkout.backToCart')}
      </Link>
      <h1 className="text-3xl font-display font-bold text-text-primary mb-8">{t('checkout.title')}</h1>

      {params.get('cancelled') && (
        <Notice tone="warning" icon={<AlertTriangle className="w-5 h-5 shrink-0" />}>
          {t('checkout.cancelled')}
        </Notice>
      )}

      <form onSubmit={handleSubmit((values) => pay.mutate(values))} noValidate className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <Card className="lg:col-span-3">
          <CardContent className="p-6 flex flex-col gap-4">
            <h2 className="text-xl font-display font-bold text-text-primary">{t('checkout.delivery')}</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label={t('checkout.firstName')}>
                <Input autoComplete="given-name" {...register('shippingFirstName')} error={!!errors.shippingFirstName} />
                {fieldError(errors.shippingFirstName?.message)}
              </Field>
              <Field label={t('checkout.lastName')}>
                <Input autoComplete="family-name" {...register('shippingLastName')} error={!!errors.shippingLastName} />
                {fieldError(errors.shippingLastName?.message)}
              </Field>
            </div>

            <Field label={t('checkout.address')}>
              <Input autoComplete="street-address" {...register('shippingAddress')} error={!!errors.shippingAddress} />
              {fieldError(errors.shippingAddress?.message)}
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <Field label={t('checkout.city')}>
                  <Input autoComplete="address-level2" {...register('shippingCity')} error={!!errors.shippingCity} />
                  {fieldError(errors.shippingCity?.message)}
                </Field>
              </div>
              <Field label={t('checkout.postalCode')}>
                <Input
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={5}
                  {...register('shippingPostalCode')}
                  error={!!errors.shippingPostalCode}
                />
                {fieldError(errors.shippingPostalCode?.message)}
              </Field>
            </div>

            <Field label={t('checkout.phone')}>
              <Input type="tel" autoComplete="tel" placeholder="+381 64 123 4567" {...register('shippingPhone')} error={!!errors.shippingPhone} />
              {fieldError(errors.shippingPhone?.message)}
            </Field>

            <Field label={t('checkout.notes')}>
              <textarea
                rows={3}
                maxLength={500}
                {...register('notes')}
                className="w-full rounded-md border border-surface-border bg-surface-card px-3 py-2 text-sm text-text-primary outline-none transition-colors focus-visible:border-primary resize-y"
              />
              {fieldError(errors.notes?.message)}
            </Field>

            <p className="text-xs text-text-muted">{t('checkout.serbiaOnly')}</p>
          </CardContent>
        </Card>

        <div className="lg:col-span-2 flex flex-col gap-4">
          <Card>
            <CardContent className="p-6">
              <h2 className="text-xl font-display font-bold text-text-primary mb-4">{t('checkout.summary')}</h2>
              {!data ? (
                <div className="space-y-3 animate-pulse" aria-busy="true">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-12 bg-surface-subtle rounded-lg" />
                  ))}
                </div>
              ) : (
                <>
                  <ul className="flex flex-col gap-3 mb-4">
                    {data.items.map((item) => (
                      <li key={item.productId} className="flex items-center gap-3 text-sm">
                        <div className="w-12 h-12 rounded-lg bg-surface-subtle p-1 shrink-0">
                          <ProductImage src={item.imageUrl} alt="" className="w-full h-full" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-text-primary line-clamp-1">{item.name}</p>
                          <p className="text-text-muted text-xs">
                            {item.quantity} × {formatRSD(item.price)}
                          </p>
                          {!item.isAvailable && (
                            <p className="text-red-500 text-xs">{t('checkout.notEnoughStock', { count: item.stockQuantity })}</p>
                          )}
                        </div>
                        <span className="font-medium text-text-primary">{formatRSD(item.lineTotal)}</span>
                      </li>
                    ))}
                  </ul>
                  <dl className="flex flex-col gap-2 text-sm border-t border-surface-border pt-4">
                    <div className="flex justify-between">
                      <dt className="text-text-muted">{t('checkout.subtotal')}</dt>
                      <dd>{formatRSD(data.subTotal)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-text-muted">{t('checkout.shipping')}</dt>
                      <dd>{data.shippingCost === 0 ? t('checkout.free') : formatRSD(data.shippingCost)}</dd>
                    </div>
                    <div className="flex justify-between text-lg font-bold text-text-primary border-t border-surface-border pt-3 mt-1">
                      <dt>{t('checkout.total')}</dt>
                      <dd className="text-primary">{formatRSD(data.total)}</dd>
                    </div>
                    <p className="text-xs text-text-muted text-right">{t('checkout.vatIncluded', { amount: formatRSD(data.vatIncluded) })}</p>
                  </dl>
                </>
              )}
            </CardContent>
          </Card>

          {data && !data.canCheckout && (
            <Notice tone="warning" icon={<AlertTriangle className="w-5 h-5 shrink-0" />}>
              {t('checkout.fixCart')}{' '}
              <Link to="/cart" className="underline font-medium">
                {t('checkout.backToCart')}
              </Link>
            </Notice>
          )}

          <Button
            type="submit"
            size="lg"
            disabled={!data || !data.canCheckout || pay.isPending || pay.isSuccess}
            leftIcon={<CreditCard className="w-5 h-5" />}
          >
            {pay.isPending || pay.isSuccess ? t('checkout.redirecting') : t('checkout.pay', { amount: data ? formatRSD(data.total) : '' })}
          </Button>
          <p className="flex items-center justify-center gap-1.5 text-xs text-text-muted">
            <Lock className="w-3.5 h-3.5" /> {t('checkout.securedByStripe')}
          </p>

          <Notice tone="info" icon={<Info className="w-5 h-5 shrink-0" />}>
            {t('checkout.testMode')}
          </Notice>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm font-semibold text-text-primary mb-1.5">{label}</span>
      {children}
    </label>
  );
}

function Notice({ tone, icon, children }: { tone: 'info' | 'warning'; icon: ReactNode; children: ReactNode }) {
  const colors =
    tone === 'warning'
      ? 'bg-orange-500/10 border-orange-500/30 text-orange-700 dark:text-orange-300'
      : 'bg-primary/5 border-primary/20 text-text-secondary';
  return (
    <div className={`flex gap-3 items-start p-4 rounded-xl border text-sm mb-2 ${colors}`} role={tone === 'warning' ? 'alert' : undefined}>
      {icon}
      <div>{children}</div>
    </div>
  );
}
