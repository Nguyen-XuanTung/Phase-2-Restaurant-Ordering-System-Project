import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  Truck,
  User,
  Utensils,
} from 'lucide-react';
import { confirmOrder, getOrders, updateOrderStatus } from '../api/orders';
import type { Order, OrderPage, OrderStatus, OrderType } from '../api/types';
import { ApiErrorAlert } from '../components/ApiErrorAlert';
import { OrderDetailModal } from '../components/OrderDetailModal';
import { useToast } from '../context/ToastContext';
import { formatDateTimeVN, formatVnd } from '../utils/format';
import {
  getStaffOrderActions,
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_ORDER,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  type StaffOrderAction,
} from '../utils/orders';

const PAGE_SIZE = 20;

export function StaffOrdersPage() {
  const { showToast } = useToast();

  // Mặc định '' = không truyền status -> backend trả hàng đợi PENDING/CONFIRMED/PROCESSING/SHIPPING
  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [typeFilter, setTypeFilter] = useState<OrderType | ''>('');
  const [page, setPage] = useState(0);

  const [data, setData] = useState<OrderPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getOrders({
        status: statusFilter || undefined,
        orderType: typeFilter || undefined,
        page,
        size: PAGE_SIZE,
      });
      setData(res);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, page]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const handleAction = async (
    order: Order,
    action: StaffOrderAction,
    onAfter?: () => void,
  ) => {
    if (action.confirmMessage && !window.confirm(action.confirmMessage)) {
      return;
    }

    const key = `${order.id}-${action.targetStatus}`;
    setBusyKey(key);
    setError(null);
    try {
      const updated =
        action.kind === 'confirm'
          ? await confirmOrder(order.id)
          : await updateOrderStatus(order.id, action.targetStatus);

      showToast(
        'success',
        `Đơn #${order.id} đã chuyển sang "${ORDER_STATUS_LABELS[updated.status]}".`,
      );
      onAfter?.();
      await loadQueue();
    } catch (err) {
      setError(err);
      void loadQueue();
    } finally {
      setBusyKey(null);
    }
  };

  const orders = data?.content ?? [];
  const totalElements = data?.totalElements ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalElements / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-espresso">Hàng đợi xử lý đơn</h1>
          <p className="mt-0.5 text-sm text-muted">
            Mặc định hiển thị đơn đang xử lý (Chờ xác nhận, Đã xác nhận, Đang chế biến, Đang giao).
            Các nút thao tác tự động tuân thủ luồng trạng thái hợp lệ.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadQueue()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-warm-border bg-white px-3.5 py-2 text-sm font-medium text-espresso transition hover:bg-sand disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-warm-border bg-white p-4">
        <div className="min-w-[220px] flex-1 sm:flex-initial">
          <label className="mb-1 block text-xs font-semibold text-muted">Trạng thái</label>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as OrderStatus | '');
              setPage(0);
            }}
            className="w-full rounded-xl border border-warm-border bg-cream px-3 py-2 text-sm outline-none transition focus:border-terracotta"
          >
            <option value="">Hàng đợi đang xử lý (mặc định)</option>
            {ORDER_STATUS_ORDER.map((st) => (
              <option key={st} value={st}>
                {ORDER_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-[160px] flex-1 sm:flex-initial">
          <label className="mb-1 block text-xs font-semibold text-muted">Hình thức</label>
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as OrderType | '');
              setPage(0);
            }}
            className="w-full rounded-xl border border-warm-border bg-cream px-3 py-2 text-sm outline-none transition focus:border-terracotta"
          >
            <option value="">Tất cả hình thức</option>
            <option value="DINE_IN">Ăn tại bàn</option>
            <option value="DELIVERY">Giao hàng</option>
          </select>
        </div>

        <div className="ml-auto text-xs font-medium text-muted">
          Tổng: <strong className="text-espresso">{totalElements}</strong> đơn
        </div>
      </div>

      {error !== null && <ApiErrorAlert error={error} onDismiss={() => setError(null)} />}

      {loading && orders.length === 0 ? (
        <div className="flex items-center justify-center rounded-2xl border border-warm-border bg-white py-16 text-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-terracotta" />
          Đang tải hàng đợi đơn…
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-warm-border bg-white p-12 text-center">
          <p className="text-base font-bold text-espresso">Không có đơn hàng nào trong danh sách</p>
          <p className="mt-1 text-sm text-muted">
            Hãy thử chọn trạng thái khác (ví dụ Hoàn tất hoặc Đã hủy) để xem lịch sử.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const actions = getStaffOrderActions(order);

            return (
              <article
                key={order.id}
                className="rounded-2xl border border-warm-border bg-white p-4 shadow-xs sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-espresso">Đơn #{order.id}</h2>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${ORDER_STATUS_BADGE_CLASSES[order.status]}`}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold text-espresso">
                        {order.orderType === 'DINE_IN' ? (
                          <Utensils className="h-3 w-3 text-terracotta" />
                        ) : (
                          <Truck className="h-3 w-3 text-terracotta" />
                        )}
                        {ORDER_TYPE_LABELS[order.orderType]}
                      </span>
                    </div>
                    <p className="text-xs text-muted">
                      Khách hàng #{order.userId} • Tạo lúc {formatDateTimeVN(order.createdAt)} •{' '}
                      {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-lg font-bold text-terracotta-dark">
                      {formatVnd(order.totalAmount)}
                    </div>
                    <div className="text-xs text-muted">
                      {order.items.reduce((s, i) => s + i.quantity, 0)} phần
                    </div>
                  </div>
                </div>

                {/* Delivery / Table details */}
                <div className="mt-3 grid gap-3 rounded-xl bg-cream/70 p-3 text-xs sm:grid-cols-2">
                  <div className="space-y-1 text-espresso">
                    {order.orderType === 'DINE_IN' ? (
                      <div className="font-semibold">
                        Số bàn: <span className="text-terracotta-dark">{order.tableNumber}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5 font-semibold">
                          <User className="h-3.5 w-3.5 text-muted" />
                          <span>{order.recipientName}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-muted">
                          <Phone className="h-3.5 w-3.5" />
                          <span>{order.shippingPhone}</span>
                        </div>
                        <div className="flex items-start gap-1.5 text-muted">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{order.shippingAddress}</span>
                        </div>
                      </>
                    )}
                    {order.note && (
                      <div className="mt-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-amber-900">
                        <strong>Ghi chú:</strong> {order.note}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1 text-espresso">
                    {order.items.map((item) => (
                      <div key={`${item.foodId}-${item.foodName}`} className="flex justify-between gap-2">
                        <span className="truncate">
                          <strong>{item.quantity}x</strong> {item.foodName}
                        </span>
                        <span className="shrink-0 text-muted">{formatVnd(item.lineTotal)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action buttons */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(order)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-warm-border bg-cream px-3.5 py-2 text-xs font-semibold text-espresso transition hover:bg-sand"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Chi tiết</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    {actions.map((action) => {
                      const key = `${order.id}-${action.targetStatus}`;
                      const isBusy = busyKey === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => void handleAction(order, action)}
                          disabled={busyKey !== null}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:opacity-60 ${
                            action.variant === 'primary'
                              ? 'bg-terracotta text-white hover:bg-terracotta-dark'
                              : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                          }`}
                        >
                          {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          <span>{action.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0 || loading}
            className="inline-flex items-center gap-1 rounded-xl border border-warm-border bg-white px-3 py-2 text-sm font-medium text-espresso transition hover:bg-sand disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Trước
          </button>
          <span className="text-sm font-medium text-muted">
            Trang <strong className="text-espresso">{page + 1}</strong> / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1 || loading}
            className="inline-flex items-center gap-1 rounded-xl border border-warm-border bg-white px-3 py-2 text-sm font-medium text-espresso transition hover:bg-sand disabled:opacity-40"
          >
            Sau
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {selectedOrder && (
        <OrderDetailModal
          initialOrder={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          renderActions={(order, refresh) =>
            getStaffOrderActions(order).map((action) => {
              const key = `${order.id}-${action.targetStatus}`;
              const isBusy = busyKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() =>
                    void handleAction(order, action, () => {
                      void refresh();
                    })
                  }
                  disabled={busyKey !== null}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${
                    action.variant === 'primary'
                      ? 'bg-terracotta text-white hover:bg-terracotta-dark'
                      : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                  }`}
                >
                  {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{action.label}</span>
                </button>
              );
            })
          }
        />
      )}
    </div>
  );
}
