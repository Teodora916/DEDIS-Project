import { apiClient } from './client';
import type { PagedResult } from './products';

export const ORDER_STATUSES = [
  'Pending',
  'Paid',
  'Processing',
  'Shipped',
  'Delivered',
  'Completed',
  'Cancelled',
  'Refunded',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface CheckoutInput {
  shippingFirstName: string;
  shippingLastName: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPostalCode: string;
  shippingPhone: string;
  notes?: string;
}

export interface CheckoutSessionDto {
  orderId: string;
  /** Stripe-hosted payment page. */
  sessionUrl: string;
}

export interface OrderItemDto {
  productId: string;
  name: string;
  sku: string;
  /** Null when the product is no longer in the catalogue. */
  slug: string | null;
  imageUrl: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface OrderSummaryDto {
  id: string;
  number: string;
  status: OrderStatus;
  totalAmount: number;
  itemCount: number;
  createdAt: string;
}

export interface OrderDetailDto extends OrderSummaryDto {
  subTotal: number;
  shippingCost: number;
  vatIncluded: number;
  shippingFirstName: string;
  shippingLastName: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPostalCode: string;
  shippingCountry: string;
  shippingPhone: string;
  notes: string | null;
  items: OrderItemDto[];
  /** Set once the Stripe webhook has confirmed the payment. */
  payment: OrderPaymentDto | null;
}

export interface OrderPaymentDto {
  paidAt: string;
  amount: number;
  receiptUrl: string | null;
  refundedAmount: number | null;
  refundedAt: string | null;
}

export const ORDERS_PAGE_SIZE = 10;

export const ordersApi = {
  checkout: (input: CheckoutInput) => apiClient.post<CheckoutSessionDto>('/api/orders/checkout', input),
  getMine: (page = 1) => apiClient.get<PagedResult<OrderSummaryDto>>(`/api/orders?page=${page}&pageSize=${ORDERS_PAGE_SIZE}`),
  get: (id: string) => apiClient.get<OrderDetailDto>(`/api/orders/${id}`, { silentError: true }),
};
