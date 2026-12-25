export type Role = 'CUSTOMER' | 'EMPLOYEE' | 'ADMIN';
export type AccountStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED';
export type FoodStatus = 'ACTIVE' | 'INACTIVE';
export type OrderType = 'DINE_IN' | 'DELIVERY';
export type PaymentMethod = 'CASH' | 'COD' | 'BANK_TRANSFER';
export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'SHIPPING'
  | 'COMPLETED'
  | 'CANCELLED';

export interface FieldError {
  field: string;
  message: string;
}

export interface ApiError {
  status: number;
  code: string;
  message: string;
  path: string;
  fieldErrors: FieldError[];
}

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  status: AccountStatus;
}

export interface TokenResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: UserAccount;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface Food {
  id: number;
  categoryId: number;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  stockQuantity: number;
  status: FoodStatus;
  version: number | null;
}

export interface FoodCreatePayload {
  categoryId: number;
  name: string;
  description?: string | null;
  price: number;
  imageUrl?: string | null;
  stockQuantity?: number | null;
  status?: FoodStatus | null;
}

export interface FoodUpdatePayload {
  categoryId: number;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  stockQuantity: number | null;
  status: FoodStatus | null;
  expectedVersion: number;
}

export interface CartItem {
  id: number;
  food: Food;
  quantity: number;
}

export interface Cart {
  id: number | null;
  userId: number;
  items: CartItem[];
}

export interface CreateDineInOrderPayload {
  orderType: 'DINE_IN';
  tableNumber: string;
  paymentMethod: 'CASH' | 'BANK_TRANSFER';
  note?: string;
}

export interface CreateDeliveryOrderPayload {
  orderType: 'DELIVERY';
  recipientName: string;
  shippingPhone: string;
  shippingAddress: string;
  paymentMethod: 'COD' | 'BANK_TRANSFER';
  note?: string;
}

export type CreateOrderPayload = CreateDineInOrderPayload | CreateDeliveryOrderPayload;

export interface OrderItem {
  foodId: number;
  foodName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  userId: number;
  orderType: OrderType;
  status: OrderStatus;
  tableNumber: string | null;
  recipientName: string | null;
  shippingPhone: string | null;
  shippingAddress: string | null;
  paymentMethod: PaymentMethod;
  note: string | null;
  confirmedBy: number | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  totalAmount: number;
}

export interface OrderPage {
  content: Order[];
  page: number;
  size: number;
  totalElements: number;
}
