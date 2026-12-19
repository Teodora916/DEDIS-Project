import { apiClient } from './client';
import type { OrderStatus } from './orders';
import type { PagedResult } from './products';

export interface DailyRevenueDto {
  /** yyyy-MM-dd, Belgrade time */
  date: string;
  revenue: number;
  orders: number;
}

export interface AdminOrderRowDto {
  id: string;
  number: string;
  customerName: string;
  customerEmail: string;
  status: OrderStatus;
  itemCount: number;
  totalAmount: number;
  createdAt: string;
}

export interface LowStockProductDto {
  id: string;
  name: string;
  sku: string;
  stockQuantity: number;
  lowStockThreshold: number;
}

export interface AdminDashboardDto {
  revenue: number;
  paidOrders: number;
  averageOrderValue: number;
  ordersToShip: number;
  pendingPayments: number;
  customers: number;
  revenueByDay: DailyRevenueDto[];
  recentOrders: AdminOrderRowDto[];
  lowStock: LowStockProductDto[];
}

// ----- Catalogue (FR-14) -----

/** Values the calculators match on; mirror CatalogueValues on the server. */
export const BULB_TYPES = ['Incandescent', 'CFL', 'Halogen', 'T8Fluorescent', 'MR16', 'PAR'] as const;
export const SMART_HOME_CATEGORIES = ['SmartPlug', 'SmartSwitch', 'SmartBulb', 'Thermostat', 'Sensor', 'Hub', 'EnergyMonitor'] as const;
export const SMART_PROTOCOLS = ['WiFi', 'Zigbee', 'Z-Wave', 'Bluetooth', 'Matter', 'Thread'] as const;

export type ProductStatusFilter = 'all' | 'active' | 'inactive';

export interface AdminProductQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  categoryId?: string;
  status?: ProductStatusFilter;
  lowStock?: boolean;
}

export interface AdminProductRowDto {
  id: string;
  name: string;
  slug: string;
  sku: string;
  categoryName: string;
  imageUrl: string | null;
  price: number;
  compareAtPrice: number | null;
  stockQuantity: number;
  lowStockThreshold: number;
  isLowStock: boolean;
  isActive: boolean;
  isFeatured: boolean;
  updatedAt: string;
}

/** Editable fields (PUT). Stock changes only through adjustStock. */
export interface SaveProductDto {
  name: string;
  sku: string;
  categoryId: string;
  brand: string | null;
  shortDescription: string | null;
  description: string;
  price: number;
  compareAtPrice: number | null;
  lowStockThreshold: number;
  isFeatured: boolean;
  imageUrls: string[];
  specifications: Record<string, string>;
  bulbType: string | null;
  socketType: string | null;
  wattageOld: number | null;
  wattageLed: number | null;
  luminousFlux: number | null;
  colorTemperature: number | null;
  cri: number | null;
  isDimmable: boolean;
  isSmartDevice: boolean;
  smartHomeCategory: string | null;
  smartProtocol: string | null;
  standbyWattage: number | null;
}

export interface CreateProductDto extends SaveProductDto {
  stockQuantity: number;
}

export interface AdminProductDto extends CreateProductDto {
  id: string;
  slug: string;
  categoryName: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductStockDto {
  productId: string;
  stockQuantity: number;
  isLowStock: boolean;
}

export interface AdminCategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  /** All products, hidden ones included */
  productCount: number;
  activeProductCount: number;
}

export interface SaveCategoryDto {
  name: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
}

function toQuery(q: AdminProductQuery): string {
  const params = new URLSearchParams();
  Object.entries(q).forEach(([key, value]) => {
    if (value !== undefined && value !== '' && value !== false) params.set(key, String(value));
  });
  const text = params.toString();
  return text ? `?${text}` : '';
}

export const adminApi = {
  dashboard: () => apiClient.get<AdminDashboardDto>('/api/admin/dashboard'),

  products: (query: AdminProductQuery) =>
    apiClient.get<PagedResult<AdminProductRowDto>>(`/api/admin/products${toQuery(query)}`),
  product: (id: string) => apiClient.get<AdminProductDto>(`/api/admin/products/${id}`, { silentError: true }),
  createProduct: (dto: CreateProductDto) => apiClient.post<AdminProductDto>('/api/admin/products', dto),
  updateProduct: (id: string, dto: SaveProductDto) => apiClient.put<AdminProductDto>(`/api/admin/products/${id}`, dto),
  setProductActive: (id: string, isActive: boolean) =>
    apiClient.patch<AdminProductDto>(`/api/admin/products/${id}/active`, { isActive }),
  adjustStock: (id: string, change: number) =>
    apiClient.patch<ProductStockDto>(`/api/admin/products/${id}/stock`, { change }),

  categories: () => apiClient.get<AdminCategoryDto[]>('/api/admin/categories'),
  createCategory: (dto: SaveCategoryDto) => apiClient.post<AdminCategoryDto>('/api/admin/categories', dto),
  updateCategory: (id: string, dto: SaveCategoryDto) => apiClient.put<AdminCategoryDto>(`/api/admin/categories/${id}`, dto),
  deleteCategory: (id: string) => apiClient.delete<void>(`/api/admin/categories/${id}`),
};
