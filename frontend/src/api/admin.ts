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

// ----- Catalogue (FR-13) -----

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

// ----- Orders (FR-14) -----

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
  /** What can still be refunded, RSD (0 = nothing to refund) */
  refundableAmount: number;
  /** Items can go back to stock (first refund, and a full one) */
  canRestock: boolean;
  /** Statuses the admin may set now; Paid and Refunded never appear (they come from Stripe) */
  nextStatuses: OrderStatus[];
}

// ----- Payments and refunds (FR-16) -----

export const PAYMENT_STATES = ['Paid', 'PartiallyRefunded', 'Refunded'] as const;
export type PaymentState = (typeof PAYMENT_STATES)[number];
export const REFUND_REASONS = ['requested_by_customer', 'duplicate', 'fraudulent'] as const;
export type RefundReason = (typeof REFUND_REASONS)[number];

export interface AdminPaymentQuery {
  page?: number;
  pageSize?: number;
  state?: PaymentState;
  /** Order number, customer e-mail or payment intent id */
  search?: string;
  from?: string;
  to?: string;
}

export interface AdminPaymentRowDto {
  id: string;
  orderId: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  customerName: string;
  customerEmail: string;
  amount: number;
  refundedAmount: number;
  netAmount: number;
  state: PaymentState;
  paidAt: string;
  refundedAt: string | null;
  paymentIntentId: string;
  receiptUrl: string | null;
}

export interface AdminPaymentsDto {
  payments: PagedResult<AdminPaymentRowDto>;
  /** Totals over every payment that matches the filters */
  count: number;
  grossAmount: number;
  refundedAmount: number;
  netAmount: number;
}

export interface RefundOrderInput {
  /** RSD; leave out for everything not yet refunded */
  amount?: number;
  reason: RefundReason;
  restock: boolean;
}

// ----- Sales reports (FR-17) -----

export const SALES_GROUPINGS = ['day', 'week', 'month'] as const;
export type SalesGrouping = (typeof SALES_GROUPINGS)[number];

export interface SalesReportQuery {
  /** yyyy-MM-dd, Belgrade time; default 30 days up to today */
  from?: string;
  to?: string;
  /** Default chosen by the server from the length of the range */
  groupBy?: SalesGrouping;
}

export interface SalesPeriodDto {
  /** yyyy-MM-dd, clipped to the report range */
  start: string;
  end: string;
  revenue: number;
  orders: number;
}

export interface TopProductDto {
  productId: string;
  name: string;
  sku: string;
  unitsSold: number;
  revenue: number;
}

export interface CategorySalesDto {
  name: string;
  unitsSold: number;
  revenue: number;
  /** Percent of product revenue */
  share: number;
}

/** Money includes VAT; revenue is what was paid minus refunds. */
export interface SalesReportDto {
  from: string;
  to: string;
  groupBy: SalesGrouping;
  revenue: number;
  grossRevenue: number;
  refunded: number;
  orders: number;
  averageOrderValue: number;
  unitsSold: number;
  periods: SalesPeriodDto[];
  topProducts: TopProductDto[];
  categories: CategorySalesDto[];
}

// ----- Settings (FR-18) -----

export interface SystemSettingDto {
  id: string;
  key: string;
  /** Invariant decimal string, e.g. "8.4119" */
  value: string;
  type: string;
  description: string | null;
  updatedAt: string | null;
}

// ----- Users (FR-15) -----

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

  refundOrder: (id: string, input: RefundOrderInput) => apiClient.post<AdminOrderDetailDto>(`/api/admin/orders/${id}/refund`, input),
  payments: (query: AdminPaymentQuery) => apiClient.get<AdminPaymentsDto>(`/api/admin/payments${toQuery(query)}`),

  salesReport: (query: SalesReportQuery) => apiClient.get<SalesReportDto>(`/api/admin/reports/sales${toQuery(query)}`),

  settings: () => apiClient.get<SystemSettingDto[]>('/api/admin/settings'),
  updateSettings: (values: Record<string, string>) => apiClient.put<SystemSettingDto[]>('/api/admin/settings', { values }),

  users: (query: AdminUserQuery) => apiClient.get<PagedResult<AdminUserDto>>(`/api/admin/users${toQuery(query)}`),
  setUserActive: (id: string, isActive: boolean) => apiClient.patch<AdminUserDto>(`/api/admin/users/${id}/active`, { isActive }),
  setUserRole: (id: string, role: UserRole) => apiClient.patch<AdminUserDto>(`/api/admin/users/${id}/role`, { role }),

  categories: () => apiClient.get<AdminCategoryDto[]>('/api/admin/categories'),
  createCategory: (dto: SaveCategoryDto) => apiClient.post<AdminCategoryDto>('/api/admin/categories', dto),
  updateCategory: (id: string, dto: SaveCategoryDto) => apiClient.put<AdminCategoryDto>(`/api/admin/categories/${id}`, dto),
  deleteCategory: (id: string) => apiClient.delete<void>(`/api/admin/categories/${id}`),
};
