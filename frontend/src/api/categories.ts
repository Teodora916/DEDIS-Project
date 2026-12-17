import { apiClient } from './client';

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  parentCategoryId: string | null;
  /** Number of active products in the category. */
  productCount: number;
}

export const categoriesApi = {
  getAll: () => apiClient.get<CategoryDto[]>('/api/categories', { skipAuth: true }),
};
