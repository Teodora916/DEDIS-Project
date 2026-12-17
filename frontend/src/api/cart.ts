import { apiClient } from './client';

export interface CartItemDto {
  productId: string;
  name: string;
  slug: string;
  sku: string | null;
  imageUrl: string | null;
  price: number;
  quantity: number;
  lineTotal: number;
  stockQuantity: number;
  /** False when more is asked than is in stock. */
  isAvailable: boolean;
}

/** Cart with amounts calculated on the server (prices include VAT). */
export interface CartDto {
  items: CartItemDto[];
  itemCount: number;
  subTotal: number;
  shippingCost: number;
  total: number;
  vatIncluded: number;
  freeShippingThreshold: number;
  canCheckout: boolean;
}

export interface CartLineInput {
  productId: string;
  quantity: number;
}

export const cartApi = {
  get: () => apiClient.get<CartDto>('/api/cart'),
  add: (line: CartLineInput) => apiClient.post<CartDto>('/api/cart/items', line),
  update: (productId: string, quantity: number) => apiClient.put<CartDto>(`/api/cart/items/${productId}`, { quantity }),
  remove: (productId: string) => apiClient.delete<CartDto>(`/api/cart/items/${productId}`),
  clear: () => apiClient.delete<void>('/api/cart'),
  merge: (items: CartLineInput[]) => apiClient.post<CartDto>('/api/cart/merge', { items }),
  /** Prices a guest cart without storing it. */
  preview: (items: CartLineInput[]) =>
    apiClient.post<CartDto>('/api/cart/preview', { items }, { skipAuth: true, silentError: true }),
};
