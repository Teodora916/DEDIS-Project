import { apiClient } from './client';
import type { OrderStatus } from './orders';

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

export const adminApi = {
  dashboard: () => apiClient.get<AdminDashboardDto>('/api/admin/dashboard'),
};
