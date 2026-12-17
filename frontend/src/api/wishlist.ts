import { apiClient } from './client';
import type { ProductListDto } from './products';

export interface WishlistItemDto {
  productId: string;
  addedAt: string;
  product: ProductListDto;
}

/** Every call returns the whole wishlist. */
export const wishlistApi = {
  get: () => apiClient.get<WishlistItemDto[]>('/api/wishlist'),
  add: (productId: string) => apiClient.post<WishlistItemDto[]>('/api/wishlist/items', { productId }),
  remove: (productId: string) => apiClient.delete<WishlistItemDto[]>(`/api/wishlist/items/${productId}`),
};
