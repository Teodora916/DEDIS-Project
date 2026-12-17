import { useEffect } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { useCartStore } from '@/stores/cartStore';

/**
 * Keeps the cart in step with the session: after login (and on every start while logged in) the guest
 * cart is merged into the server cart and mirrored; after logout the mirror is dropped.
 */
export function CartSync() {
  const userId = useAuthStore((s) => (s.isAuthenticated ? (s.user?.id ?? null) : null));

  useEffect(() => {
    const cart = useCartStore.getState();
    if (userId) void cart.syncWithServer(userId);
    else if (cart.syncedUserId) cart.resetLocal();
  }, [userId]);

  return null;
}
