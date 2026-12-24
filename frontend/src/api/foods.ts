import { apiRequest } from './client';
import type { Food, FoodCreatePayload, FoodUpdatePayload } from './types';

export function getFoods(categoryId?: number): Promise<Food[]> {
  const params = new URLSearchParams();
  if (categoryId !== undefined) {
    params.set('categoryId', String(categoryId));
  }
  const qs = params.toString();
  return apiRequest<Food[]>(`/api/foods${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    auth: false,
  });
}

export function searchFoods(keyword: string, categoryId?: number): Promise<Food[]> {
  const params = new URLSearchParams();
  params.set('q', keyword);
  if (categoryId !== undefined) {
    params.set('categoryId', String(categoryId));
  }
  return apiRequest<Food[]>(`/api/foods/search?${params.toString()}`, {
    method: 'GET',
    auth: false,
  });
}

export function getFoodById(id: number, asAdmin = false): Promise<Food> {
  return apiRequest<Food>(`/api/foods/${id}`, {
    method: 'GET',
    auth: asAdmin,
  });
}

export function createFood(payload: FoodCreatePayload): Promise<Food> {
  return apiRequest<Food>('/api/foods', {
    method: 'POST',
    auth: true,
    body: {
      categoryId: payload.categoryId,
      name: payload.name,
      description: payload.description ?? null,
      price: payload.price,
      imageUrl: payload.imageUrl ?? null,
      stockQuantity: payload.stockQuantity ?? 0,
      status: payload.status ?? 'ACTIVE',
    },
  });
}

export function updateFood(id: number, payload: FoodUpdatePayload): Promise<Food> {
  // Bắt buộc gửi expectedVersion trong JSON body (thiếu sẽ bị 428 VERSION_PRECONDITION_REQUIRED).
  return apiRequest<Food>(`/api/foods/${id}`, {
    method: 'PUT',
    auth: true,
    body: {
      categoryId: payload.categoryId,
      name: payload.name,
      description: payload.description,
      price: payload.price,
      imageUrl: payload.imageUrl,
      stockQuantity: payload.stockQuantity,
      status: payload.status,
      expectedVersion: payload.expectedVersion,
    },
  });
}

export function deleteFood(id: number): Promise<void> {
  return apiRequest<void>(`/api/foods/${id}`, {
    method: 'DELETE',
    auth: true,
  });
}
