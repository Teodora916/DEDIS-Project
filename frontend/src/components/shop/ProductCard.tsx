import { memo, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShoppingCart, Star } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ProductImage } from './ProductImage';
import { WishlistButton } from './WishlistButton';
import type { ProductListDto } from '@/api/products';
import { useCartStore } from '@/stores/cartStore';
import { formatNumber, formatRSD } from '@/lib/utils';

/** Product tile in the shop grid (FR-08), with quick add to cart and a wishlist heart. */
export const ProductCard = memo(function ProductCard({ product }: { product: ProductListDto }) {
  const { t } = useTranslation('shop');
  const addItem = useCartStore((s) => s.addItem);
  const outOfStock = product.stockQuantity <= 0;
  const onSale = product.compareAtPrice !== null && product.compareAtPrice > product.price;

  const handleAddToCart = async (e: MouseEvent) => {
    e.preventDefault(); // the whole card is a link
    const added = await addItem({
      productId: product.id,
      name: product.name,
      price: product.price,
      quantity: 1,
      slug: product.slug,
      imageUrl: product.imageUrl ?? undefined,
    });
    if (added) toast.success(t('card.added', { name: product.name }));
  };

  return (
    <Link to={`/shop/${product.slug}`} className="group h-full block">
      <Card className="h-full flex flex-col hover:-translate-y-1 hover:shadow-lg transition-all duration-300 overflow-hidden relative">
        <div className="absolute top-2 left-2 flex flex-col items-start gap-1 z-10">
          {product.isFeatured && <Badge variant="new">{t('card.featured')}</Badge>}
          {onSale && <Badge variant="sale">{t('card.sale')}</Badge>}
          {outOfStock ? (
            <Badge variant="secondary">{t('card.outOfStock')}</Badge>
          ) : (
            product.isLowStock && <Badge variant="low-stock">{t('card.lowStock')}</Badge>
          )}
        </div>

        <WishlistButton
          productId={product.id}
          productName={product.name}
          className="absolute top-2 right-2 z-10 w-9 h-9 bg-surface-card/90 shadow-sm"
        />

        <div className="aspect-square bg-surface-subtle p-4 flex items-center justify-center overflow-hidden">
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            className="w-full h-full group-hover:scale-105 transition-transform duration-500"
          />
        </div>

        <CardContent className="p-4 flex-1 flex flex-col">
          <div className="text-xs text-text-muted mb-1">{product.categoryName}</div>
          <h3 className="font-medium text-text-primary text-sm line-clamp-2 leading-snug mb-2 group-hover:text-primary transition-colors">
            {product.name}
          </h3>

          <div className="flex items-center gap-1 mb-3 text-xs">
            {product.reviewCount > 0 ? (
              <>
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span className="font-medium">{formatNumber(product.averageRating, 1)}</span>
                <span className="text-text-muted">({product.reviewCount})</span>
              </>
            ) : (
              <span className="text-text-muted">{t('card.noReviews')}</span>
            )}
          </div>

          <div className="mt-auto flex items-end justify-between gap-2">
            <div className="flex flex-col">
              {onSale && (
                <span className="text-xs text-text-muted line-through mb-0.5">{formatRSD(product.compareAtPrice!)}</span>
              )}
              <span className="font-bold text-primary">{formatRSD(product.price)}</span>
            </div>
            <Button
              size="icon"
              variant="secondary"
              onClick={handleAddToCart}
              disabled={outOfStock}
              aria-label={t('card.addToCart')}
              title={t('card.addToCart')}
            >
              <ShoppingCart className="w-4 h-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
});
