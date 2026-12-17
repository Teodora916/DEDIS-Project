import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProductCard } from '@/components/shop/ProductCard';
import { useAuthStore } from '@/stores/authStore';
import { useWishlistStore } from '@/stores/wishlistStore';

/** The user's saved products. Behind ProtectedRoute; removing the heart takes a product off the page. */
export function WishlistPage() {
  const { t } = useTranslation('shop');
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const items = useWishlistStore((s) => s.items);
  const loaded = useWishlistStore((s) => s.loadedFor !== null && s.loadedFor === userId);

  // Reload on every visit so prices and stock are current
  useEffect(() => {
    if (userId) void useWishlistStore.getState().load(userId);
  }, [userId]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-red-500/10 flex items-center justify-center text-red-500">
          <Heart className="w-6 h-6 fill-current" />
        </div>
        <div>
          <h1 className="text-3xl font-display font-bold text-text-primary">{t('wishlist.title')}</h1>
          <p className="text-text-muted">
            {loaded && items.length > 0 ? t('wishlist.count', { count: items.length }) : t('wishlist.subtitle')}
          </p>
        </div>
      </div>

      {!loaded ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-pulse" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="aspect-[3/4] bg-surface-subtle rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-surface-card border border-surface-border rounded-3xl p-12 text-center max-w-lg mx-auto">
          <div className="w-20 h-20 bg-surface-subtle rounded-full flex items-center justify-center mx-auto mb-6">
            <Heart className="w-10 h-10 text-text-muted" />
          </div>
          <h2 className="text-2xl font-bold text-text-primary mb-2">{t('wishlist.emptyTitle')}</h2>
          <p className="text-text-muted mb-8">{t('wishlist.emptyText')}</p>
          <Link to="/shop">
            <Button leftIcon={<ArrowLeft className="w-4 h-4" />}>{t('product.backToShop')}</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {items.map((item) => (
            <ProductCard key={item.productId} product={item.product} />
          ))}
        </div>
      )}
    </div>
  );
}
