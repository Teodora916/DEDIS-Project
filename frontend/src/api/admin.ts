import { apiClient } from './client';
import type { OrderDetailDto, OrderStatus } from './orders';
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

// ----- Orders (FR-15) -----

export interface AdminOrderQuery {
  page?: number;
  pageSize?: number;
  /** Without a status, abandoned checkouts are left out */
  status?: OrderStatus;
  /** Order number, customer e-mail or name */
  search?: string;
  /** yyyy-MM-dd, Belgrade time */
  from?: string;
  /** yyyy-MM-dd (inclusive) */
  to?: string;
}

export interface AdminOrderDetailDto extends OrderDetailDto {
  customerId: string;
  customerName: string;
  customerEmail: string;
  stripeSessionId: string | null;
  stripePaymentIntentId: string | null;
  updatedAt: string;
  /** Statuses the admin may set now; Paid and Refunded never appear (they come from Stripe) */
  nextStatuses: OrderStatus[];
}

// ----- Users (FR-16) -----

export const USER_ROLES = ['ADMIN', 'CUSTOMER'] as const;
export type UserRole = (typeof USER_ROLES)[number];
export type UserStatusFilter = 'all' | 'active' | 'inactive';

export interface AdminUserQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  role?: UserRole;
  status?: UserStatusFilter;
}

export interface AdminUserDto {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  /** Orders with a confirmed Stripe payment */
  paidOrders: number;
  /** Paid minus refunded, RSD */
  totalSpent: number;
  /** The admin looking at the list: cannot deactivate or demote themselves */
  isCurrentUser: boolean;
}

function toQuery(q: object): string {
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

  orders: (query: AdminOrderQuery) => apiClient.get<PagedResult<AdminOrderRowDto>>(`/api/admin/orders${toQuery(query)}`),
  order: (id: string) => apiClient.get<AdminOrderDetailDto>(`/api/admin/orders/${id}`, { silentError: true }),
  updateOrderStatus: (id: string, status: OrderStatus) =>
    apiClient.patch<AdminOrderDetailDto>(`/api/admin/orders/${id}/status`, { status }),

  users: (query: AdminUserQuery) => apiClient.get<PagedResult<AdminUserDto>>(`/api/admin/users${toQuery(query)}`),
  setUserActive: (id: string, isActive: boolean) => apiClient.patch<AdminUserDto>(`/api/admin/users/${id}/active`, { isActive }),
  setUserRole: (id: string, role: UserRole) => apiClient.patch<AdminUserDto>(`/api/admin/users/${id}/role`, { role }),

  categories: () => apiClient.get<AdminCategoryDto[]>('/api/admin/categories'),
  createCategory: (dto: SaveCategoryDto) => apiClient.post<AdminCategoryDto>('/api/admin/categories', dto),
  updateCategory: (id: string, dto: SaveCategoryDto) => apiClient.put<AdminCategoryDto>(`/api/admin/categories/${id}`, dto),
  deleteCategory: (id: string) => apiClient.delete<void>(`/api/admin/categories/${id}`),
};
