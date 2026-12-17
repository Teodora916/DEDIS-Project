import { useEffect } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { useWishlistStore } from '@/stores/wishlistStore';

/** Loads the wishlist mirror after login (and on every start while logged in) and drops it after logout. */
export function WishlistSync() {
  const userId = useAuthStore((s) => (s.isAuthenticated ? (s.user?.id ?? null) : null));

  useEffect(() => {
    const wishlist = useWishlistStore.getState();
    if (userId) {
      if (wishlist.loadedFor !== userId) void wishlist.load(userId);
    } else if (wishlist.loadedFor) {
      wishlist.reset();
    }
  }, [userId]);

  return null;
}
