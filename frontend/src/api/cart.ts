import { apiRequest } from './client';
import type { Cart } from './types';

export function getCart(): Promise<Cart> {
  return apiRequest<Cart>('/api/cart', {
    method: 'GET',
    auth: true,
  });
}

export function addCartItem(foodId: number, quantity: number): Promise<Cart> {
  return apiRequest<Cart>('/api/cart/items', {
    method: 'POST',
    auth: true,
    body: { foodId, quantity },
  });
}

export function updateCartItem(cartItemId: number, quantity: number): Promise<Cart> {
  return apiRequest<Cart>(`/api/cart/items/${cartItemId}`, {
    method: 'PUT',
    auth: true,
    body: { quantity },
  });
}

export function removeCartItem(cartItemId: number): Promise<Cart> {
  return apiRequest<Cart>(`/api/cart/items/${cartItemId}`, {
    method: 'DELETE',
    auth: true,
  });
}
