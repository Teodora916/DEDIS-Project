import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Calculator, Check, ChevronLeft, ChevronRight, Minus, Package, Plus, ShoppingCart, Star, Wifi } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ProductImage } from '@/components/shop/ProductImage';
import { productsApi, type ProductDetailDto } from '@/api/products';
import { useCartStore } from '@/stores/cartStore';
import { WishlistButton } from '@/components/shop/WishlistButton';
import { cn, formatKwh, formatNumber, formatRSD } from '@/lib/utils';

/** Hours a day used for the "saves about X kWh a year" hint on LED products. */
const HINT_HOURS_PER_DAY = 4;

export function ProductDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { t } = useTranslation('shop');
  const product = useQuery({ queryKey: ['product', slug], queryFn: () => productsApi.getBySlug(slug), retry: false });

  if (product.isPending) return <DetailSkeleton />;

  if (product.isError) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-24 text-center">
        <Package className="w-16 h-16 text-text-muted mx-auto mb-4" />
        <h1 className="text-2xl font-bold mb-2">{t('product.notFound')}</h1>
        <p className="text-text-muted mb-6">{t('product.notFoundText')}</p>
        <Link to="/shop">
          <Button leftIcon={<ArrowLeft className="w-4 h-4" />}>{t('product.backToShop')}</Button>
        </Link>
      </div>
    );
  }

  // Keyed by product so the gallery and quantity reset when another product opens
  return <ProductDetail key={product.data.id} product={product.data} />;
}

function ProductDetail({ product }: { product: ProductDetailDto }) {
  const { t } = useTranslation('shop');
  const addItem = useCartStore((s) => s.addItem);
  const [quantity, setQuantity] = useState(1);
  const [imageIndex, setImageIndex] = useState(0);

  const images = product.imageUrls.length > 0 ? product.imageUrls : product.imageUrl ? [product.imageUrl] : [null];
  const outOfStock = product.stockQuantity <= 0;
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : null;
  const kwhSaved =
    product.wattageOld && product.wattageLed
      ? ((product.wattageOld - product.wattageLed) * HINT_HOURS_PER_DAY * 365) / 1000
      : null;

  const keySpecs = [
    product.wattageLed && { label: t('product.specs.ledPower'), value: `${product.wattageLed} W` },
    product.wattageOld && { label: t('product.specs.replaces'), value: `${product.wattageOld} W` },
    product.luminousFlux && { label: t('product.specs.flux'), value: `${formatNumber(product.luminousFlux)} lm` },
    product.colorTemperature && { label: t('product.specs.colorTemperature'), value: `${product.colorTemperature} K` },
    product.cri && { label: t('product.specs.cri'), value: `${product.cri}` },
    product.socketType && { label: t('product.specs.socket'), value: product.socketType },
    product.standbyWattage !== null && { label: t('product.specs.standby'), value: `${formatNumber(product.standbyWattage, 1)} W` },
    product.bulbType && { label: t('product.specs.dimmable'), value: product.isDimmable ? t('product.yes') : t('product.no') },
  ].filter((s): s is { label: string; value: string } => Boolean(s));

  const handleAddToCart = async () => {
    const added = await addItem({
      productId: product.id,
      name: product.name,
      price: product.price,
      quantity,
      imageUrl: images[0] ?? undefined,
      sku: product.sku,
      slug: product.slug,
    });
    if (added) toast.success(t('card.added', { name: product.name }));
  };

  const go = (delta: number) => setImageIndex((i) => (i + delta + images.length) % images.length);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      <nav aria-label={t('product.breadcrumb')} className="flex flex-wrap items-center gap-2 text-sm text-text-muted mb-8">
        <Link to="/shop" className="hover:text-primary transition-colors flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> {t('title')}
        </Link>
        <span>/</span>
        <Link to={`/shop?category=${encodeURIComponent(product.categorySlug)}`} className="hover:text-primary transition-colors">
          {product.categoryName}
        </Link>
        <span>/</span>
        <span className="text-text-primary font-medium">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        {/* Gallery */}
        <div className="flex flex-col gap-4">
          <div className="relative aspect-square bg-surface-subtle rounded-2xl overflow-hidden border border-surface-border">
            <ProductImage src={images[imageIndex]} alt={product.name} className="w-full h-full p-8" />
            {images.length > 1 && (
              <>
                <GalleryButton side="left" label={t('product.previousImage')} onClick={() => go(-1)} />
                <GalleryButton side="right" label={t('product.nextImage')} onClick={() => go(1)} />
              </>
            )}
            {discount && (
              <div className="absolute top-4 left-4">
                <Badge variant="sale">-{discount}%</Badge>
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {images.map((src, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={t('product.showImage', { n: i + 1 })}
                  aria-current={i === imageIndex}
                  onClick={() => setImageIndex(i)}
                  className={cn(
                    'w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-surface-subtle transition-colors',
                    i === imageIndex ? 'border-primary' : 'border-surface-border hover:border-primary/50',
                  )}
                >
                  <ProductImage src={src} alt="" className="w-full h-full p-1" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex flex-col">
          <div className="flex flex-wrap gap-2 mb-3">
            <span className="text-sm text-text-muted bg-surface-subtle px-3 py-1 rounded-full border border-surface-border">
              {product.categoryName}
            </span>
            {product.isSmartDevice && (
              <span className="text-sm text-primary bg-accent/10 px-3 py-1 rounded-full border border-accent/20 flex items-center gap-1">
                <Wifi className="w-3.5 h-3.5" /> {product.smartProtocol ?? t('product.smart')}
              </span>
            )}
            {product.isFeatured && <Badge variant="new">{t('card.featured')}</Badge>}
          </div>

          <h1 className="text-3xl font-display font-bold text-text-primary mb-4 leading-tight">{product.name}</h1>

          <div className="flex items-center gap-2 mb-6">
            <Stars rating={product.averageRating} />
            {product.reviewCount > 0 ? (
              <span className="text-sm text-text-muted">
                {formatNumber(product.averageRating, 1)} · {t('product.reviewCount', { count: product.reviewCount })}
              </span>
            ) : (
              <span className="text-sm text-text-muted">{t('card.noReviews')}</span>
            )}
          </div>

          <div className="flex items-end gap-3 mb-6">
            <span className="text-4xl font-display font-bold text-primary">{formatRSD(product.price)}</span>
            {discount && <span className="text-xl text-text-muted line-through mb-1">{formatRSD(product.compareAtPrice!)}</span>}
          </div>

          {product.shortDescription && <p className="text-text-secondary mb-6 leading-relaxed">{product.shortDescription}</p>}

          <StockLine stock={product.stockQuantity} low={product.isLowStock} />

          {keySpecs.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              {keySpecs.map((s) => (
                <div key={s.label} className="bg-surface-subtle rounded-xl p-3 border border-surface-border text-center">
                  <div className="text-base font-bold text-text-primary">{s.value}</div>
                  <div className="text-xs text-text-muted">{s.label}</div>
                </div>
              ))}
            </div>
          )}

          {kwhSaved !== null && kwhSaved > 0 && (
            <Link
              to="/calculator/led"
              className="flex items-start gap-3 mb-6 p-4 rounded-xl border border-accent/30 bg-accent/5 text-sm text-text-secondary hover:border-accent transition-colors"
            >
              <Calculator className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <span>
                {t('product.savingHint', { kwh: formatKwh(kwhSaved), hours: HINT_HOURS_PER_DAY, old: product.wattageOld })}{' '}
                <span className="font-semibold text-primary">{t('product.toCalculator')}</span>
              </span>
            </Link>
          )}

          <div className="flex items-center gap-3 mb-6">
            <div className="flex items-center border border-surface-border rounded-xl overflow-hidden">
              <button
                type="button"
                aria-label={t('product.decrease')}
                disabled={outOfStock || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-4 py-3 text-text-muted hover:text-text-primary hover:bg-surface-subtle disabled:opacity-40 transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 py-3 text-text-primary font-semibold min-w-12 text-center" aria-live="polite">
                {quantity}
              </span>
              <button
                type="button"
                aria-label={t('product.increase')}
                disabled={outOfStock || quantity >= product.stockQuantity}
                onClick={() => setQuantity((q) => Math.min(product.stockQuantity, q + 1))}
                className="px-4 py-3 text-text-muted hover:text-text-primary hover:bg-surface-subtle disabled:opacity-40 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <Button size="lg" className="flex-1" onClick={handleAddToCart} disabled={outOfStock} leftIcon={<ShoppingCart className="w-5 h-5" />}>
              {t('card.addToCart')}
            </Button>
            <WishlistButton
              productId={product.id}
              productName={product.name}
              className="w-12 border border-surface-border hover:bg-surface-subtle rounded-xl"
              iconClassName="w-6 h-6"
            />
          </div>

          <ul className="flex flex-col gap-2 p-4 bg-surface-subtle rounded-xl border border-surface-border text-sm text-text-secondary">
            <li className="flex items-center gap-2">
              <Check className="w-4 h-4 text-accent shrink-0" /> {t('product.sku', { sku: product.sku })}
            </li>
            {product.brand && (
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-accent shrink-0" /> {t('product.brand', { brand: product.brand })}
              </li>
            )}
          </ul>
        </div>
      </div>

      {(product.description || Object.keys(product.specifications).length > 0) && (
        <div className="mt-16 grid grid-cols-1 lg:grid-cols-2 gap-8">
          {product.description && (
            <Card>
              <CardContent className="p-6">
                <h2 className="text-xl font-display font-bold mb-4">{t('product.description')}</h2>
                <p className="text-text-secondary leading-relaxed whitespace-pre-line">{product.description}</p>
              </CardContent>
            </Card>
          )}
          {Object.keys(product.specifications).length > 0 && (
            <Card>
              <CardContent className="p-6">
                <h2 className="text-xl font-display font-bold mb-4">{t('product.specifications')}</h2>
                <dl className="divide-y divide-surface-border">
                  {Object.entries(product.specifications).map(([key, value]) => (
                    <div key={key} className="flex justify-between gap-4 py-2.5 text-sm">
                      <dt className="text-text-muted">{key}</dt>
                      <dd className="font-medium text-text-primary text-right">{value}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn('w-4 h-4', star <= Math.round(rating) ? 'fill-amber-400 text-amber-400' : 'text-surface-border')}
        />
      ))}
    </div>
  );
}

function StockLine({ stock, low }: { stock: number; low: boolean }) {
  const { t } = useTranslation('shop');
  const [text, color] =
    stock <= 0
      ? [t('card.outOfStock'), 'text-red-500 bg-red-500']
      : low
        ? [t('product.lowStock', { count: stock }), 'text-orange-500 bg-orange-500']
        : [t('product.inStock', { count: stock }), 'text-accent bg-accent'];
  const [textColor, dotColor] = color.split(' ');
  return (
    <div className={cn('flex items-center gap-2 mb-6 text-sm font-medium', textColor)}>
      <span className={cn('w-2 h-2 rounded-full', dotColor)} />
      {text}
    </div>
  );
}

function GalleryButton({ side, label, onClick }: { side: 'left' | 'right'; label: string; onClick: () => void }) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        'absolute top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/80 text-gray-800 backdrop-blur-sm flex items-center justify-center shadow-md hover:bg-white transition-colors',
        side === 'left' ? 'left-3' : 'right-3',
      )}
    >
      <Icon className="w-5 h-5" />
    </button>
  );
}

function DetailSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 animate-pulse">
        <div className="aspect-square bg-surface-subtle rounded-2xl" />
        <div className="space-y-6">
          <div className="h-8 bg-surface-subtle rounded-full w-3/4" />
          <div className="h-4 bg-surface-subtle rounded-full w-1/2" />
          <div className="h-12 bg-surface-subtle rounded-xl w-1/3" />
          <div className="space-y-2">
            <div className="h-3 bg-surface-subtle rounded-full" />
            <div className="h-3 bg-surface-subtle rounded-full w-5/6" />
          </div>
        </div>
      </div>
    </div>
  );
}
