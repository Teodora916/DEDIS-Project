import type { MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Heart } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '@/stores/authStore';
import { useWishlistStore } from '@/stores/wishlistStore';
import { cn } from '@/lib/utils';

interface WishlistButtonProps {
  productId: string;
  productName: string;
  className?: string;
  /** Icon size in Tailwind units, e.g. "w-5 h-5". */
  iconClassName?: string;
}

/** Heart toggle for a product. Guests are sent to the login page and come back here afterwards. */
export function WishlistButton({ productId, productName, className, iconClassName = 'w-5 h-5' }: WishlistButtonProps) {
  const { t } = useTranslation('shop');
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const saved = useWishlistStore((s) => s.ids.has(productId));
  const busy = useWishlistStore((s) => s.pending.has(productId));
  const toggle = useWishlistStore((s) => s.toggle);
  const label = saved ? t('wishlist.remove') : t('wishlist.add');

  const handleClick = async (e: MouseEvent) => {
    e.preventDefault(); // the button may sit inside a product link
    e.stopPropagation();
    if (!isAuthenticated) {
      toast.info(t('wishlist.loginRequired'));
      navigate(`/auth/login?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    const nowSaved = await toggle(productId);
    if (nowSaved === true) toast.success(t('wishlist.added', { name: productName }));
    else if (nowSaved === false) toast.success(t('wishlist.removed', { name: productName }));
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      aria-pressed={saved}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex items-center justify-center rounded-full transition-colors disabled:opacity-60',
        saved ? 'text-red-500' : 'text-text-muted hover:text-red-500',
        className,
      )}
    >
      <Heart className={cn(iconClassName, saved && 'fill-current')} />
    </button>
  );
}
