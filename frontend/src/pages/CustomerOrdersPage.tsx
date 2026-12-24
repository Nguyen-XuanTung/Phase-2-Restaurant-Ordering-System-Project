import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  RefreshCw,
  Truck,
  Utensils,
  XCircle,
} from 'lucide-react';
import { cancelOrder, getOrders } from '../api/orders';
import type { Order, OrderPage, OrderStatus, OrderType } from '../api/types';
import { ApiErrorAlert } from '../components/ApiErrorAlert';
import { OrderDetailModal } from '../components/OrderDetailModal';
import { useToast } from '../context/ToastContext';
import { formatDateTimeVN, formatVnd } from '../utils/format';
import {
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_ORDER,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
} from '../utils/orders';

const PAGE_SIZE = 10;

export function CustomerOrdersPage() {
  const location = useLocation();
  const { showToast } = useToast();
  const createdOrderId = (location.state as { createdOrderId?: number } | null)?.createdOrderId;

  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [typeFilter, setTypeFilter] = useState<OrderType | ''>('');
  const [page, setPage] = useState(0);

  const [data, setData] = useState<OrderPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const loadOrders = useCallback(async () => {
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
    void loadOrders();
  }, [loadOrders]);

  const handleCancel = async (order: Order, onAfter?: () => void) => {
    if (order.status !== 'PENDING') return;
    if (!window.confirm(`Bạn chắc chắn muốn hủy đơn #${order.id}? Tồn kho sẽ được hoàn lại.`)) {
      return;
    }

    setCancellingId(order.id);
    setError(null);
    try {
      const updated = await cancelOrder(order.id);
      setData((prev) =>
        prev
          ? {
              ...prev,
              content: prev.content.map((o) => (o.id === updated.id ? updated : o)),
            }
          : prev,
      );
      showToast('success', `Đã hủy đơn hàng #${order.id}.`);
      onAfter?.();
    } catch (err) {
      setError(err);
      void loadOrders();
    } finally {
      setCancellingId(null);
    }
  };

  const orders = data?.content ?? [];
  const totalElements = data?.totalElements ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalElements / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-espresso">Đơn hàng của tôi</h1>
          <p className="mt-0.5 text-sm text-muted">
            Theo dõi trạng thái, xem snapshot món và hủy đơn khi còn chờ xác nhận (PENDING).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOrders()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-warm-border bg-white px-3.5 py-2 text-sm font-medium text-espresso transition hover:bg-sand disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {createdOrderId && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Đơn hàng <strong>#{createdOrderId}</strong> đã được tạo thành công và đang chờ nhà hàng
          xác nhận.
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-warm-border bg-white p-4">
        <div className="min-w-[180px] flex-1 sm:flex-initial">
          <label className="mb-1 block text-xs font-semibold text-muted">Trạng thái</label>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as OrderStatus | '');
              setPage(0);
            }}
            className="w-full rounded-xl border border-warm-border bg-cream px-3 py-2 text-sm outline-none transition focus:border-terracotta"
          >
            <option value="">Tất cả trạng thái</option>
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
          Đang tải danh sách đơn hàng…
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-warm-border bg-white p-12 text-center">
          <p className="text-base font-bold text-espresso">Chưa có đơn hàng nào</p>
          <p className="mt-1 text-sm text-muted">
            {statusFilter || typeFilter
              ? 'Không có đơn nào khớp với bộ lọc hiện tại.'
              : 'Hãy đặt món đầu tiên từ thực đơn ByteMe.'}
          </p>
          {!statusFilter && !typeFilter && (
            <Link
              to="/"
              className="mt-4 inline-flex rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-terracotta-dark"
            >
              Xem thực đơn
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <article
              key={order.id}
              className={`rounded-2xl border bg-white p-4 shadow-xs transition sm:p-5 ${
                order.id === createdOrderId ? 'border-emerald-300 ring-1 ring-emerald-200' : 'border-warm-border'
              }`}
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
                    <span className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-0.5 text-xs font-medium text-muted">
                      {order.orderType === 'DINE_IN' ? (
                        <Utensils className="h-3 w-3" />
                      ) : (
                        <Truck className="h-3 w-3" />
                      )}
                      {ORDER_TYPE_LABELS[order.orderType]}
                      {order.orderType === 'DINE_IN' && order.tableNumber
                        ? ` • Bàn ${order.tableNumber}`
                        : ''}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    Đặt lúc {formatDateTimeVN(order.createdAt)} •{' '}
                    {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                  </p>
                </div>

                <div className="text-right">
                  <div className="text-xs text-muted">{order.items.length} dòng món</div>
                  <div className="text-lg font-bold text-terracotta-dark">
                    {formatVnd(order.totalAmount)}
                  </div>
                </div>
              </div>

              <div className="mt-3 border-t border-warm-border/70 pt-3">
                <p className="line-clamp-1 text-sm text-muted">
                  {order.items.map((item) => `${item.quantity}x ${item.foodName}`).join(', ')}
                </p>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                {order.status === 'PENDING' && (
                  <button
                    type="button"
                    onClick={() => void handleCancel(order)}
                    disabled={cancellingId === order.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                  >
                    {cancellingId === order.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    <span>Hủy đơn</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedOrder(order)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cream px-3.5 py-2 text-xs font-semibold text-espresso transition hover:bg-sand"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Xem chi tiết</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Pagination */}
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
            order.status === 'PENDING' ? (
              <button
                type="button"
                onClick={() =>
                  void handleCancel(order, () => {
                    void refresh();
                  })
                }
                disabled={cancellingId === order.id}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
              >
                {cancellingId === order.id && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Hủy đơn</span>
              </button>
            ) : null
          }
        />
      )}
    </div>
  );
}
