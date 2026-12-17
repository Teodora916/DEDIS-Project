import { create } from 'zustand';
import { wishlistApi, type WishlistItemDto } from '@/api/wishlist';

interface WishlistState {
  items: WishlistItemDto[];
  /** Ids of the saved products, for the heart buttons. */
  ids: Set<string>;
  /** User whose wishlist is loaded; null for guests. */
  loadedFor: string | null;
  pending: Set<string>;
  load: (userId: string) => Promise<void>;
  /** Adds or removes a product; returns the new state (saved or not), or null when the call failed. */
  toggle: (productId: string) => Promise<boolean | null>;
  reset: () => void;
}

const toState = (items: WishlistItemDto[]) => ({ items, ids: new Set(items.map((i) => i.productId)) });

/**
 * The wishlist lives only on the server (it needs an account), so this store is a mirror that is not persisted.
 * WishlistSync loads it after login and clears it after logout.
 */
export const useWishlistStore = create<WishlistState>()((set, get) => ({
  items: [],
  ids: new Set(),
  loadedFor: null,
  pending: new Set(),

  load: async (userId) => {
    try {
      const items = await wishlistApi.get();
      set({ ...toState(items), loadedFor: userId });
    } catch {
      // apiClient already reported the error; the hearts stay empty
    }
  },

  toggle: async (productId) => {
    const { ids, pending } = get();
    if (pending.has(productId)) return null;
    const saved = ids.has(productId);
    set({ pending: new Set(pending).add(productId) });
    try {
      const items = saved ? await wishlistApi.remove(productId) : await wishlistApi.add(productId);
      set(toState(items));
      return !saved;
    } catch {
      return null;
    } finally {
      const next = new Set(get().pending);
      next.delete(productId);
      set({ pending: next });
    }
  },

  reset: () => set({ ...toState([]), loadedFor: null, pending: new Set() }),
}));
