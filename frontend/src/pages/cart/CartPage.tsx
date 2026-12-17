import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ArrowLeft, Minus, Plus, ShoppingBag, Trash2, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ProductImage } from '@/components/shop/ProductImage';
import { cartApi, type CartDto, type CartItemDto } from '@/api/cart';
import { useCartStore } from '@/stores/cartStore';
import { useAuthStore } from '@/stores/authStore';
import { formatRSD } from '@/lib/utils';

const MAX_QUANTITY = 100;

/** Cart (FR-09). Amounts always come from the server: the user's cart, or a priced preview for guests. */
export function CartPage() {
  const { t } = useTranslation('shop');
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { items, updateQuantity, removeItem, clearCart } = useCartStore();

  const lines = items.map((i) => ({ productId: i.productId, quantity: i.quantity }));
  const cart = useQuery({
    queryKey: ['cart', isAuthenticated, lines],
    queryFn: () => (isAuthenticated ? cartApi.get() : cartApi.preview(lines)),
    enabled: items.length > 0,
    placeholderData: keepPreviousData,
  });

  // A guest cart can hold products that were removed from the catalogue meanwhile: drop them
  useEffect(() => {
    if (isAuthenticated || !cart.data || cart.isPlaceholderData) return;
    const known = new Set(cart.data.items.map((i) => i.productId));
    useCartStore.getState().items.filter((i) => !known.has(i.productId)).forEach((i) => void removeItem(i.productId));
  }, [cart.data, cart.isPlaceholderData, isAuthenticated, removeItem]);

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 flex flex-col items-center text-center">
        <div className="w-24 h-24 bg-surface-subtle rounded-full flex items-center justify-center mb-6">
          <ShoppingBag className="w-10 h-10 text-text-muted" />
        </div>
        <h1 className="text-3xl font-display font-bold text-text-primary mb-4">{t('cart.emptyTitle')}</h1>
        <p className="text-text-muted mb-8">{t('cart.emptyText')}</p>
        <Link to="/shop">
          <Button size="lg" leftIcon={<ArrowLeft className="w-4 h-4" />}>
            {t('product.backToShop')}
          </Button>
        </Link>
      </div>
    );
  }

  const data = cart.data;
  const checkout = () => navigate(isAuthenticated ? '/checkout' : `/auth/login?next=${encodeURIComponent('/checkout')}`);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      <h1 className="text-3xl font-display font-bold text-text-primary mb-2">{t('cart.title')}</h1>
      <p className="text-text-muted mb-8">{t('cart.subtitle', { count: data?.itemCount ?? 0 })}</p>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 flex flex-col gap-4">
          <Card>
            <CardContent className="p-0">
              {!data ? (
                <div className="p-6 space-y-4 animate-pulse">
                  {items.map((i) => (
                    <div key={i.productId} className="h-20 bg-surface-subtle rounded-xl" />
                  ))}
                </div>
              ) : (
                <ul className={`divide-y divide-surface-border transition-opacity ${cart.isFetching ? 'opacity-70' : ''}`}>
                  {data.items.map((item) => (
                    <CartLine
                      key={item.productId}
                      item={item}
                      onQuantity={(q) => void updateQuantity(item.productId, q)}
                      onRemove={() => void removeItem(item.productId)}
                    />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <div className="flex justify-between items-center">
            <Link to="/shop" className="text-sm font-medium text-primary hover:underline inline-flex items-center gap-1">
              <ArrowLeft className="w-4 h-4" /> {t('cart.continueShopping')}
            </Link>
            <button
              type="button"
              onClick={() => window.confirm(t('cart.confirmClear')) && void clearCart()}
              className="text-sm text-text-muted hover:text-red-500 transition-colors"
            >
              {t('cart.clear')}
            </button>
          </div>
        </div>

        <div className="lg:col-span-1">
          <Card className="sticky top-24">
            <CardContent className="p-6">
              <h2 className="text-lg font-display font-semibold mb-6">{t('cart.summary')}</h2>
              {data ? <Summary cart={data} /> : <div className="h-32 bg-surface-subtle rounded-xl animate-pulse" />}

              {data && !data.canCheckout && data.items.length > 0 && (
                <p className="flex gap-2 text-sm text-orange-600 mb-4">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /> {t('cart.fixStock')}
                </p>
              )}
              <Button size="lg" className="w-full" disabled={!data?.canCheckout} onClick={checkout}>
                {isAuthenticated ? t('cart.checkout') : t('cart.loginToCheckout')}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function CartLine({ item, onQuantity, onRemove }: { item: CartItemDto; onQuantity: (q: number) => void; onRemove: () => void }) {
  const { t } = useTranslation('shop');
  const max = Math.min(item.stockQuantity, MAX_QUANTITY);

  return (
    <li className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 sm:p-6">
      <div className="flex items-center gap-4 flex-1 min-w-0">
        <Link to={`/shop/${item.slug}`} className="w-20 h-20 bg-surface-subtle rounded-xl shrink-0 p-2">
          <ProductImage src={item.imageUrl} alt={item.name} className="w-full h-full" />
        </Link>
        <div className="min-w-0">
          <Link to={`/shop/${item.slug}`} className="font-medium text-text-primary hover:text-primary transition-colors line-clamp-2">
            {item.name}
          </Link>
          <div className="text-xs text-text-muted mt-1">{t('cart.unitPrice', { price: formatRSD(item.price) })}</div>
          {!item.isAvailable && (
            <div className="text-xs text-orange-600 font-medium mt-1">
              {item.stockQuantity > 0 ? t('product.lowStock', { count: item.stockQuantity }) : t('card.outOfStock')}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-6">
        <div className="flex items-center border border-surface-border rounded-lg">
          <button
            type="button"
            aria-label={t('product.decrease')}
            disabled={item.quantity <= 1}
            onClick={() => onQuantity(item.quantity - 1)}
            className="p-2 text-text-muted hover:text-text-primary disabled:opacity-40"
          >
            <Minus className="w-4 h-4" />
          </button>
          <span className="w-10 text-center font-semibold" aria-live="polite">
            {item.quantity}
          </span>
          <button
            type="button"
            aria-label={t('product.increase')}
            disabled={item.quantity >= max}
            onClick={() => onQuantity(item.quantity + 1)}
            className="p-2 text-text-muted hover:text-text-primary disabled:opacity-40"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <div className="w-28 text-right font-bold text-primary">{formatRSD(item.lineTotal)}</div>
        <button
          type="button"
          aria-label={t('cart.remove', { name: item.name })}
          onClick={onRemove}
          className="p-2 text-text-muted hover:text-red-500 rounded-lg transition-colors"
        >
          <Trash2 className="w-5 h-5" />
        </button>
      </div>
    </li>
  );
}

function Summary({ cart }: { cart: CartDto }) {
  const { t } = useTranslation('shop');
  const missing = cart.freeShippingThreshold - cart.subTotal;

  return (
    <>
      <dl className="flex flex-col gap-3 text-sm mb-6 pb-6 border-b border-surface-border">
        <div className="flex justify-between">
          <dt className="text-text-muted">{t('cart.subtotal')}</dt>
          <dd className="font-medium text-text-primary">{formatRSD(cart.subTotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-text-muted">{t('cart.shipping')}</dt>
          <dd className={cart.shippingCost === 0 ? 'font-bold text-accent' : 'font-medium text-text-primary'}>
            {cart.shippingCost === 0 ? t('cart.free') : formatRSD(cart.shippingCost)}
          </dd>
        </div>
      </dl>

      {missing > 0 && (
        <p className="flex gap-2 text-xs text-text-secondary bg-surface-subtle p-3 rounded-lg mb-6">
          <Truck className="w-4 h-4 shrink-0 text-primary" />
          {t('cart.freeShippingHint', { amount: formatRSD(missing) })}
        </p>
      )}

      <div className="flex justify-between items-end mb-1">
        <span className="font-semibold text-text-primary">{t('cart.total')}</span>
        <span className="text-2xl font-display font-bold text-primary">{formatRSD(cart.total)}</span>
      </div>
      <p className="text-xs text-text-muted text-right mb-6">{t('cart.vatIncluded', { amount: formatRSD(cart.vatIncluded) })}</p>
    </>
  );
}
