import { apiRequest } from './client';
import type { CreateOrderPayload, Order, OrderPage, OrderStatus, OrderType } from './types';

export function createOrder(payload: CreateOrderPayload): Promise<Order> {
  // Quy tắc chặt theo orderType: chỉ gửi đúng field thuộc loại đơn đó.
  let body: Record<string, unknown>;
  if (payload.orderType === 'DINE_IN') {
    body = {
      orderType: 'DINE_IN',
      tableNumber: payload.tableNumber,
      paymentMethod: payload.paymentMethod,
      ...(payload.note ? { note: payload.note } : {}),
    };
  } else {
    body = {
      orderType: 'DELIVERY',
      recipientName: payload.recipientName,
      shippingPhone: payload.shippingPhone,
      shippingAddress: payload.shippingAddress,
      paymentMethod: payload.paymentMethod,
      ...(payload.note ? { note: payload.note } : {}),
    };
  }

  return apiRequest<Order>('/api/orders', {
    method: 'POST',
    auth: true,
    body,
  });
}

export interface ListOrdersParams {
  status?: OrderStatus;
  orderType?: OrderType;
  page?: number;
  size?: number;
}

export function getOrders(params: ListOrdersParams = {}): Promise<OrderPage> {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.orderType) qs.set('orderType', params.orderType);
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.size !== undefined) qs.set('size', String(params.size));
  const query = qs.toString();

  return apiRequest<OrderPage>(`/api/orders${query ? `?${query}` : ''}`, {
    method: 'GET',
    auth: true,
  });
}

export function getOrderById(orderId: number): Promise<Order> {
  return apiRequest<Order>(`/api/orders/${orderId}`, {
    method: 'GET',
    auth: true,
  });
}

export function cancelOrder(orderId: number): Promise<Order> {
  return apiRequest<Order>(`/api/orders/${orderId}`, {
    method: 'DELETE',
    auth: true,
  });
}

export function confirmOrder(orderId: number): Promise<Order> {
  // Không gửi body cho endpoint confirm.
  return apiRequest<Order>(`/api/orders/${orderId}/confirm`, {
    method: 'POST',
    auth: true,
  });
}

export function updateOrderStatus(orderId: number, status: OrderStatus): Promise<Order> {
  return apiRequest<Order>(`/api/orders/${orderId}/status`, {
    method: 'PUT',
    auth: true,
    body: { status },
  });
}
