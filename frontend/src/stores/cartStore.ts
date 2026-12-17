import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { cartApi, type CartDto } from '@/api/cart';
import { useAuthStore } from './authStore';

/**
 * Cart (FR-09). Guests keep it in the browser; for a logged-in user the server cart is the source of
 * truth and this store mirrors it, so the navbar badge and the pages read one place.
 */
export interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  slug?: string;
  imageUrl?: string;
  sku?: string;
}

interface CartState {
  items: CartItem[];
  /** User whose server cart the items mirror; null while they are a guest cart. */
  syncedUserId: string | null;

  /** Resolves to false when the server refused the change (the API client has shown why). */
  addItem: (item: CartItem) => Promise<boolean>;
  updateQuantity: (productId: string, quantity: number) => Promise<boolean>;
  removeItem: (productId: string) => Promise<boolean>;
  clearCart: () => Promise<void>;
  /** After login or on start: merge a guest cart into the server cart, then mirror the server. */
  syncWithServer: (userId: string) => Promise<void>;
  /** After logout: forget the mirrored cart (it stays on the server). */
  resetLocal: () => void;
  /** Replace the mirror with a cart returned by the API. */
  applyServerCart: (cart: CartDto) => void;

  getTotalItems: () => number;
  getSubtotal: () => number;
}

const loggedIn = () => useAuthStore.getState().isAuthenticated;

/** The sync in progress: a second call (React StrictMode runs effects twice) must not merge the cart again. */
let syncing: Promise<void> | null = null;

const fromServer = (cart: CartDto): CartItem[] =>
  cart.items.map((i) => ({
    productId: i.productId,
    name: i.name,
    price: i.price,
    quantity: i.quantity,
    slug: i.slug,
    imageUrl: i.imageUrl ?? undefined,
    sku: i.sku ?? undefined,
  }));

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => {
      /** Runs a server change and mirrors the result; false if the API refused it. */
      const serverChange = async (call: () => Promise<CartDto>) => {
        try {
          get().applyServerCart(await call());
          return true;
        } catch {
          return false;
        }
      };

      return {
        items: [],
        syncedUserId: null,

        addItem: async (item) => {
          if (loggedIn()) return serverChange(() => cartApi.add({ productId: item.productId, quantity: item.quantity }));
          set((s) => {
            const existing = s.items.find((i) => i.productId === item.productId);
            return {
              items: existing
                ? s.items.map((i) => (i.productId === item.productId ? { ...i, quantity: i.quantity + item.quantity } : i))
                : [...s.items, item],
            };
          });
          return true;
        },

        updateQuantity: async (productId, quantity) => {
          if (loggedIn()) return serverChange(() => cartApi.update(productId, quantity));
          set((s) => ({ items: s.items.map((i) => (i.productId === productId ? { ...i, quantity } : i)) }));
          return true;
        },

        removeItem: async (productId) => {
          if (loggedIn()) return serverChange(() => cartApi.remove(productId));
          set((s) => ({ items: s.items.filter((i) => i.productId !== productId) }));
          return true;
        },

        clearCart: async () => {
          if (loggedIn()) await cartApi.clear().catch(() => undefined);
          set({ items: [] });
        },

        syncWithServer: (userId) => {
          syncing ??= (async () => {
            const { items, syncedUserId } = get();
            try {
              // Only a guest cart is merged; a mirror of another account's cart is dropped
              const cart =
                syncedUserId === null && items.length > 0
                  ? await cartApi.merge(items.map((i) => ({ productId: i.productId, quantity: i.quantity })))
                  : await cartApi.get();
              set({ items: fromServer(cart), syncedUserId: userId });
            } catch {
              // Offline or session expired: keep what we have and try again on the next start
            } finally {
              syncing = null;
            }
          })();
          return syncing;
        },

        resetLocal: () => set({ items: [], syncedUserId: null }),

        applyServerCart: (cart) => set({ items: fromServer(cart) }),

        getTotalItems: () => get().items.reduce((sum, i) => sum + i.quantity, 0),
        getSubtotal: () => get().items.reduce((sum, i) => sum + i.price * i.quantity, 0),
      };
    },
    { name: 'lumisave-cart', partialize: (s) => ({ items: s.items, syncedUserId: s.syncedUserId }) },
  ),
);
