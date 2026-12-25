import type { Order, OrderStatus, OrderType, PaymentMethod, Role } from '../api/types';

export const ORDER_STATUS_ORDER: readonly OrderStatus[] = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPING',
  'COMPLETED',
  'CANCELLED',
] as const;

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  PROCESSING: 'Đang chế biến',
  SHIPPING: 'Đang giao hàng',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
};

export const ORDER_STATUS_BADGE_CLASSES: Record<OrderStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  CONFIRMED: 'bg-sky-50 text-sky-800 border-sky-200',
  PROCESSING: 'bg-orange-50 text-orange-800 border-orange-200',
  SHIPPING: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  COMPLETED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CANCELLED: 'bg-rose-50 text-rose-800 border-rose-200',
};

export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  DINE_IN: 'Ăn tại bàn',
  DELIVERY: 'Giao hàng',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Tiền mặt',
  COD: 'Thanh toán khi nhận hàng (COD)',
  BANK_TRANSFER: 'Chuyển khoản ngân hàng',
};

export const ROLE_LABELS: Record<Role, string> = {
  CUSTOMER: 'Khách hàng',
  EMPLOYEE: 'Nhân viên',
  ADMIN: 'Quản trị viên',
};

export function getDefaultRouteForRole(role: Role): string {
  switch (role) {
    case 'ADMIN':
      return '/admin/foods';
    case 'EMPLOYEE':
      return '/staff/orders';
    case 'CUSTOMER':
    default:
      return '/';
  }
}

export interface StaffOrderAction {
  kind: 'confirm' | 'status';
  targetStatus: OrderStatus;
  label: string;
  variant: 'primary' | 'danger';
  confirmMessage?: string;
}

/**
 * Luồng chuyển trạng thái hợp lệ duy nhất cho EMPLOYEE:
 * - PENDING -> CONFIRMED hoặc CANCELLED
 * - CONFIRMED -> PROCESSING hoặc CANCELLED
 * - PROCESSING -> COMPLETED (DINE_IN), SHIPPING (DELIVERY), hoặc CANCELLED
 * - SHIPPING -> COMPLETED (KHÔNG được hủy)
 * - COMPLETED / CANCELLED -> không chuyển tiếp
 */
export function getStaffOrderActions(order: Pick<Order, 'status' | 'orderType'>): StaffOrderAction[] {
  switch (order.status) {
    case 'PENDING':
      return [
        {
          kind: 'confirm',
          targetStatus: 'CONFIRMED',
          label: 'Xác nhận đơn',
          variant: 'primary',
        },
        {
          kind: 'status',
          targetStatus: 'CANCELLED',
          label: 'Hủy đơn',
          variant: 'danger',
          confirmMessage: 'Bạn chắc chắn muốn hủy đơn này? Tồn kho sẽ được hoàn lại.',
        },
      ];
    case 'CONFIRMED':
      return [
        {
          kind: 'status',
          targetStatus: 'PROCESSING',
          label: 'Bắt đầu chế biến',
          variant: 'primary',
        },
        {
          kind: 'status',
          targetStatus: 'CANCELLED',
          label: 'Hủy đơn',
          variant: 'danger',
          confirmMessage: 'Bạn chắc chắn muốn hủy đơn đã xác nhận này? Tồn kho sẽ được hoàn lại.',
        },
      ];
    case 'PROCESSING':
      if (order.orderType === 'DINE_IN') {
        return [
          {
            kind: 'status',
            targetStatus: 'COMPLETED',
            label: 'Hoàn tất',
            variant: 'primary',
          },
          {
            kind: 'status',
            targetStatus: 'CANCELLED',
            label: 'Hủy đơn',
            variant: 'danger',
            confirmMessage: 'Bạn chắc chắn muốn hủy đơn đang chế biến này? Tồn kho sẽ được hoàn lại.',
          },
        ];
      }
      return [
        {
          kind: 'status',
          targetStatus: 'SHIPPING',
          label: 'Giao hàng',
          variant: 'primary',
        },
        {
          kind: 'status',
          targetStatus: 'CANCELLED',
          label: 'Hủy đơn',
          variant: 'danger',
          confirmMessage: 'Bạn chắc chắn muốn hủy đơn đang chế biến này? Tồn kho sẽ được hoàn lại.',
        },
      ];
    case 'SHIPPING':
      return [
        {
          kind: 'status',
          targetStatus: 'COMPLETED',
          label: 'Hoàn tất giao hàng',
          variant: 'primary',
        },
      ];
    case 'COMPLETED':
    case 'CANCELLED':
    default:
      return [];
  }
}
