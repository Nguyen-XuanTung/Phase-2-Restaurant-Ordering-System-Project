import { useEffect, useState, type ReactNode } from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Phone,
  ReceiptText,
  Truck,
  User,
  Utensils,
  X,
  XCircle,
} from 'lucide-react';
import { getOrderById } from '../api/orders';
import type { Order } from '../api/types';
import { formatDateTimeVN, formatVnd } from '../utils/format';
import {
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
} from '../utils/orders';
import { ApiErrorAlert } from './ApiErrorAlert';

interface OrderDetailModalProps {
  initialOrder: Order;
  onClose: () => void;
  renderActions?: (order: Order, refresh: () => Promise<void>) => ReactNode;
}

interface TimelineStep {
  key: string;
  label: string;
  timestamp: string | null;
  done: boolean;
  active: boolean;
  isCancelled?: boolean;
}

function buildTimeline(order: Order): TimelineStep[] {
  const isDelivery = order.orderType === 'DELIVERY';
  const status = order.status;

  if (status === 'CANCELLED') {
    const steps: TimelineStep[] = [
      {
        key: 'created',
        label: 'Tạo đơn',
        timestamp: order.createdAt,
        done: true,
        active: false,
      },
    ];
    if (order.confirmedAt) {
      steps.push({
        key: 'confirmed',
        label: 'Đã xác nhận',
        timestamp: order.confirmedAt,
        done: true,
        active: false,
      });
    }
    steps.push({
      key: 'cancelled',
      label: 'Đã hủy đơn',
      timestamp: order.cancelledAt ?? order.updatedAt,
      done: true,
      active: true,
      isCancelled: true,
    });
    return steps;
  }

  const rankMap = {
    PENDING: 0,
    CONFIRMED: 1,
    PROCESSING: 2,
    SHIPPING: 3,
    COMPLETED: isDelivery ? 4 : 3,
  } as const;
  const currentRank = rankMap[status];

  const steps: TimelineStep[] = [
    {
      key: 'created',
      label: 'Tạo đơn (Chờ xác nhận)',
      timestamp: order.createdAt,
      done: true,
      active: currentRank === 0,
    },
    {
      key: 'confirmed',
      label: 'Đã xác nhận',
      timestamp: order.confirmedAt,
      done: currentRank >= 1,
      active: currentRank === 1,
    },
    {
      key: 'processing',
      label: 'Đang chế biến',
      timestamp: null,
      done: currentRank >= 2,
      active: currentRank === 2,
    },
  ];

  if (isDelivery) {
    steps.push({
      key: 'shipping',
      label: 'Đang giao hàng',
      timestamp: null,
      done: currentRank >= 3,
      active: currentRank === 3,
    });
  }

  steps.push({
    key: 'completed',
    label: 'Hoàn tất',
    timestamp: order.completedAt,
    done: status === 'COMPLETED',
    active: status === 'COMPLETED',
  });

  return steps;
}

export function OrderDetailModal({ initialOrder, onClose, renderActions }: OrderDetailModalProps) {
  const [order, setOrder] = useState<Order>(initialOrder);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const loadOrder = async () => {
    setLoading(true);
    setError(null);
    try {
      const fresh = await getOrderById(initialOrder.id);
      setOrder(fresh);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setOrder(initialOrder);
    void loadOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOrder.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const timeline = buildTimeline(order);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Chi tiết đơn hàng #${order.id}`}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-warm-border bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-warm-border bg-white px-5 py-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <ReceiptText className="h-5 w-5 text-terracotta" />
            <h2 className="text-lg font-bold text-espresso">Đơn hàng #{order.id}</h2>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${ORDER_STATUS_BADGE_CLASSES[order.status]}`}
            >
              {ORDER_STATUS_LABELS[order.status]}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted transition hover:bg-sand hover:text-espresso"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {error !== null && <ApiErrorAlert error={error} />}

          {/* Info grid */}
          <div className="grid gap-3 rounded-xl border border-warm-border bg-cream/60 p-4 text-sm sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-muted">
                {order.orderType === 'DINE_IN' ? (
                  <Utensils className="h-4 w-4 text-terracotta" />
                ) : (
                  <Truck className="h-4 w-4 text-terracotta" />
                )}
                <span>Hình thức:</span>
                <strong className="text-espresso">{ORDER_TYPE_LABELS[order.orderType]}</strong>
              </div>
              {order.orderType === 'DINE_IN' && order.tableNumber && (
                <div className="pl-6 text-espresso">
                  Số bàn: <strong>{order.tableNumber}</strong>
                </div>
              )}
              {order.orderType === 'DELIVERY' && (
                <div className="space-y-1 pl-6 text-espresso">
                  <div className="flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-muted" />
                    <span>{order.recipientName}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-muted" />
                    <span>{order.shippingPhone}</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" />
                    <span>{order.shippingAddress}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-muted">
                Thanh toán:{' '}
                <strong className="text-espresso">
                  {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                </strong>
              </div>
              <div className="text-muted">
                Cập nhật cuối:{' '}
                <span className="font-medium text-espresso">
                  {formatDateTimeVN(order.updatedAt)}
                </span>
              </div>
              {order.confirmedBy !== null && (
                <div className="text-muted">
                  Nhân viên xác nhận:{' '}
                  <span className="font-medium text-espresso">ID #{order.confirmedBy}</span>
                </div>
              )}
              {order.note && (
                <div className="rounded-lg border border-warm-border bg-white px-2.5 py-1.5 text-xs text-espresso">
                  <span className="font-semibold text-muted">Ghi chú:</span> {order.note}
                </div>
              )}
            </div>
          </div>

          {/* Timeline */}
          <div>
            <h3 className="mb-3 text-sm font-bold text-espresso">Tiến trình trạng thái</h3>
            <ol className="relative space-y-3 border-l-2 border-warm-border pl-5">
              {timeline.map((step) => (
                <li key={step.key} className="relative">
                  <span
                    className={`absolute top-0.5 -left-[27px] flex h-4 w-4 items-center justify-center rounded-full bg-white ring-2 ${
                      step.isCancelled
                        ? 'text-rose-600 ring-rose-300'
                        : step.done
                          ? step.active
                            ? 'text-terracotta ring-terracotta'
                            : 'text-emerald-600 ring-emerald-300'
                          : 'text-warm-border ring-warm-border'
                    }`}
                  >
                    {step.isCancelled ? (
                      <XCircle className="h-3.5 w-3.5" />
                    ) : step.done ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                  </span>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span
                      className={`font-medium ${
                        step.isCancelled
                          ? 'text-rose-700'
                          : step.active
                            ? 'text-terracotta-dark'
                            : step.done
                              ? 'text-espresso'
                              : 'text-muted/70'
                      }`}
                    >
                      {step.label}
                    </span>
                    <span className="text-xs text-muted">
                      {step.timestamp ? formatDateTimeVN(step.timestamp) : step.done ? 'Đã qua bước này' : 'Chưa tới'}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* Snapshot Items */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold text-espresso">Danh sách món (snapshot lúc đặt)</h3>
              {loading && (
                <span className="inline-flex items-center gap-1 text-xs text-muted">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Đang đồng bộ…
                </span>
              )}
            </div>
            <div className="overflow-x-auto rounded-xl border border-warm-border">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="bg-sand/60 text-xs font-semibold text-muted uppercase">
                  <tr>
                    <th className="px-3.5 py-2.5">Món ăn</th>
                    <th className="px-3.5 py-2.5 text-right">Đơn giá</th>
                    <th className="px-3.5 py-2.5 text-center">SL</th>
                    <th className="px-3.5 py-2.5 text-right">Thành tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-warm-border">
                  {order.items.map((item) => (
                    <tr key={`${item.foodId}-${item.foodName}`} className="bg-white">
                      <td className="px-3.5 py-2.5 font-medium text-espresso">
                        {item.foodName}
                        <span className="ml-1.5 text-xs font-normal text-muted">
                          (#{item.foodId})
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-muted">
                        {formatVnd(item.unitPrice)}
                      </td>
                      <td className="px-3.5 py-2.5 text-center font-medium text-espresso">
                        {item.quantity}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-semibold text-espresso">
                        {formatVnd(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-cream">
                  <tr>
                    <td colSpan={3} className="px-3.5 py-3 text-right font-semibold text-espresso">
                      Tổng cộng
                    </td>
                    <td className="px-3.5 py-3 text-right text-base font-bold text-terracotta-dark">
                      {formatVnd(order.totalAmount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2.5 border-t border-warm-border bg-white px-5 py-3.5">
          {renderActions && renderActions(order, loadOrder)}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-warm-border bg-cream px-4 py-2 text-sm font-semibold text-espresso transition hover:bg-sand"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
