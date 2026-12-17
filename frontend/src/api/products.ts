import { apiClient } from './client';

/** Product as returned in lists, cards and calculator recommendations. */
export interface ProductListDto {
  id: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice: number | null;
  stockQuantity: number;
  categoryName: string;
  imageUrl: string | null;
  averageRating: number;
  reviewCount: number;
  isSmartDevice: boolean;
  smartProtocol: string | null;
  wattageLed: number | null;
  wattageOld: number | null;
  isLowStock: boolean;
  isFeatured: boolean;
}

/** Everything the product page shows. */
export interface ProductDetailDto extends ProductListDto {
  description: string;
  shortDescription: string | null;
  sku: string;
  brand: string | null;
  categorySlug: string;
  imageUrls: string[];
  specifications: Record<string, string>;
  socketType: string | null;
  bulbType: string | null;
  colorTemperature: number | null;
  luminousFlux: number | null;
  cri: number | null;
  isDimmable: boolean;
  standbyWattage: number | null;
  smartHomeCategory: string | null;
}

export const PRODUCT_SORTS = ['featured', 'price-asc', 'price-desc', 'name', 'newest', 'rating'] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

/** Query of GET /api/products; empty values are left out of the URL. */
export interface ProductFilterParams {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  isSmartDevice?: boolean;
  protocol?: string;
  bulbType?: string;
  inStock?: boolean;
  sort?: ProductSort;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

function toQuery(params: object): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '' && value !== false) query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}

export const productsApi = {
  getProducts: (filter: ProductFilterParams) =>
    // Errors are shown inline on the page, not as a toast
    apiClient.get<PagedResult<ProductListDto>>(`/api/products${toQuery(filter)}`, { skipAuth: true, silentError: true }),
  getBySlug: (slug: string) =>
    apiClient.get<ProductDetailDto>(`/api/products/slug/${encodeURIComponent(slug)}`, { skipAuth: true, silentError: true }),
};
