import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  ShoppingCart,
  Trash2,
  Truck,
  Utensils,
} from 'lucide-react';
import { createOrder } from '../api/orders';
import type { OrderType } from '../api/types';
import { ApiErrorAlert } from '../components/ApiErrorAlert';
import { FoodImage } from '../components/FoodImage';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatVnd } from '../utils/format';

export function CartPage() {
  const { user } = useAuth();
  const { cart, loading, refreshCart, updateItem, removeItem, clearLocalCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [error, setError] = useState<unknown>(null);

  // Checkout state
  const [orderType, setOrderType] = useState<OrderType>('DINE_IN');
  const [tableNumber, setTableNumber] = useState('');
  const [dineInPayment, setDineInPayment] = useState<'CASH' | 'BANK_TRANSFER'>('CASH');

  const [recipientName, setRecipientName] = useState(user?.fullName ?? '');
  const [shippingPhone, setShippingPhone] = useState(user?.phone ?? '');
  const [shippingAddress, setShippingAddress] = useState('');
  const [deliveryPayment, setDeliveryPayment] = useState<'COD' | 'BANK_TRANSFER'>('COD');

  const [note, setNote] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [placingOrder, setPlacingOrder] = useState(false);

  const items = cart?.items ?? [];

  const subtotal = useMemo(() => {
    return items.reduce((sum, item) => sum + item.food.price * item.quantity, 0);
  }, [items]);

  const hasUnavailableItem = items.some((item) => item.food.status !== 'ACTIVE');
  const hasStockWarning = items.some((item) => item.quantity > item.food.stockQuantity);

  const handleQuantityChange = async (cartItemId: number, nextQuantity: number) => {
    if (nextQuantity < 1) return;
    setBusyItemId(cartItemId);
    setError(null);
    try {
      await updateItem(cartItemId, nextQuantity);
    } catch (err) {
      setError(err);
    } finally {
      setBusyItemId(null);
    }
  };

  const handleRemove = async (cartItemId: number, name: string) => {
    setBusyItemId(cartItemId);
    setError(null);
    try {
      await removeItem(cartItemId);
      showToast('info', `Đã xóa "${name}" khỏi giỏ hàng.`);
    } catch (err) {
      setError(err);
    } finally {
      setBusyItemId(null);
    }
  };

  const handleRefresh = async () => {
    setError(null);
    try {
      await refreshCart();
    } catch (err) {
      setError(err);
    }
  };

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setError(null);

    if (items.length === 0) {
      setValidationError('Giỏ hàng đang trống. Vui lòng thêm món trước khi đặt.');
      return;
    }

    const trimmedNote = note.trim();

    if (orderType === 'DINE_IN') {
      const trimmedTable = tableNumber.trim();
      if (!trimmedTable) {
        setValidationError('Vui lòng nhập số bàn.');
        return;
      }
      setPlacingOrder(true);
      try {
        const order = await createOrder({
          orderType: 'DINE_IN',
          tableNumber: trimmedTable,
          paymentMethod: dineInPayment,
          ...(trimmedNote ? { note: trimmedNote } : {}),
        });
        clearLocalCart();
        void refreshCart().catch(() => {});
        showToast('success', `Đặt đơn #${order.id} thành công!`);
        navigate('/orders', { state: { createdOrderId: order.id } });
      } catch (err) {
        setError(err);
      } finally {
        setPlacingOrder(false);
      }
    } else {
      const trimmedRecipient = recipientName.trim();
      const trimmedPhone = shippingPhone.trim();
      const trimmedAddress = shippingAddress.trim();
      if (!trimmedRecipient || !trimmedPhone || !trimmedAddress) {
        setValidationError('Vui lòng điền đầy đủ tên người nhận, số điện thoại và địa chỉ giao hàng.');
        return;
      }
      setPlacingOrder(true);
      try {
        const order = await createOrder({
          orderType: 'DELIVERY',
          recipientName: trimmedRecipient,
          shippingPhone: trimmedPhone,
          shippingAddress: trimmedAddress,
          paymentMethod: deliveryPayment,
          ...(trimmedNote ? { note: trimmedNote } : {}),
        });
        clearLocalCart();
        void refreshCart().catch(() => {});
        showToast('success', `Đặt đơn giao hàng #${order.id} thành công!`);
        navigate('/orders', { state: { createdOrderId: order.id } });
      } catch (err) {
        setError(err);
      } finally {
        setPlacingOrder(false);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-espresso">Giỏ hàng & Đặt đơn</h1>
          <p className="mt-0.5 text-sm text-muted">
            Giỏ hàng không giữ chỗ tồn kho — tồn kho chỉ được kiểm tra và trừ khi bấm đặt đơn.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-warm-border bg-white px-3.5 py-2 text-sm font-medium text-espresso transition hover:bg-sand disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới giỏ</span>
        </button>
      </div>

      {error !== null && <ApiErrorAlert error={error} onDismiss={() => setError(null)} />}

      {(hasUnavailableItem || hasStockWarning) && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div className="space-y-0.5">
            {hasUnavailableItem && (
              <p className="font-medium">
                Có món trong giỏ hiện đã ngừng bán (INACTIVE). Hãy xóa món đó trước khi đặt đơn.
              </p>
            )}
            {hasStockWarning && (
              <p className="font-medium">
                Một số món trong giỏ đang có số lượng vượt quá tồn kho hiện tại.
              </p>
            )}
          </div>
        </div>
      )}

      {loading && !cart ? (
        <div className="flex items-center justify-center rounded-2xl border border-warm-border bg-white py-16 text-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-terracotta" />
          Đang tải giỏ hàng…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-warm-border bg-white p-12 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-sand text-muted">
            <ShoppingCart className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-espresso">Giỏ hàng của bạn đang trống</h2>
          <p className="mt-1 text-sm text-muted">Hãy quay lại thực đơn để chọn những món ngon nhé.</p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-terracotta-dark"
          >
            Xem thực đơn
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Cart items list */}
          <div className="space-y-3 lg:col-span-7">
            {items.map((item) => {
              const isInactive = item.food.status !== 'ACTIVE';
              const exceedsStock = item.quantity > item.food.stockQuantity;
              const isBusy = busyItemId === item.id;

              return (
                <div
                  key={item.id}
                  className={`flex flex-col gap-4 rounded-2xl border bg-white p-4 sm:flex-row sm:items-center ${
                    isInactive || exceedsStock ? 'border-amber-300' : 'border-warm-border'
                  }`}
                >
                  <FoodImage
                    src={item.food.imageUrl}
                    alt={item.food.name}
                    categoryId={item.food.categoryId}
                    className="h-20 w-full shrink-0 rounded-xl sm:w-20"
                  />

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-espresso">{item.food.name}</h3>
                      {isInactive && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          Ngừng bán
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted">
                      Đơn giá: <strong className="text-espresso">{formatVnd(item.food.price)}</strong>
                      <span className="mx-2 text-warm-border">•</span>
                      <span>Tồn kho: {item.food.stockQuantity}</span>
                    </p>
                    {exceedsStock && (
                      <p className="text-xs font-semibold text-amber-700">
                        Số lượng vượt quá tồn kho hiện có ({item.food.stockQuantity}).
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-2">
                    <div className="text-sm font-bold text-terracotta-dark">
                      {formatVnd(item.food.price * item.quantity)}
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="inline-flex items-center rounded-xl border border-warm-border bg-cream">
                        <button
                          type="button"
                          onClick={() => void handleQuantityChange(item.id, item.quantity - 1)}
                          disabled={isBusy || item.quantity <= 1}
                          className="p-2 text-espresso transition hover:bg-sand disabled:opacity-40"
                          aria-label="Giảm số lượng"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-8 text-center text-sm font-semibold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleQuantityChange(item.id, item.quantity + 1)}
                          disabled={isBusy}
                          className="p-2 text-espresso transition hover:bg-sand disabled:opacity-40"
                          aria-label="Tăng số lượng"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleRemove(item.id, item.food.name)}
                        disabled={isBusy}
                        className="rounded-xl border border-warm-border p-2 text-muted transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                        aria-label="Xóa món"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Checkout form */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handlePlaceOrder}
              className="sticky top-22 space-y-5 rounded-2xl border border-warm-border bg-white p-5 shadow-sm"
            >
              <h2 className="text-lg font-bold text-espresso">Thông tin đặt đơn</h2>

              {/* OrderType switcher */}
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-cream p-1">
                <button
                  type="button"
                  onClick={() => {
                    setOrderType('DINE_IN');
                    setValidationError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
                    orderType === 'DINE_IN'
                      ? 'bg-white text-terracotta-dark shadow-xs'
                      : 'text-muted hover:text-espresso'
                  }`}
                >
                  <Utensils className="h-4 w-4" />
                  <span>Ăn tại bàn</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOrderType('DELIVERY');
                    setValidationError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
                    orderType === 'DELIVERY'
                      ? 'bg-white text-terracotta-dark shadow-xs'
                      : 'text-muted hover:text-espresso'
                  }`}
                >
                  <Truck className="h-4 w-4" />
                  <span>Giao hàng</span>
                </button>
              </div>

              {validationError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
                  {validationError}
                </div>
              )}

              {orderType === 'DINE_IN' ? (
                <div className="space-y-3.5">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-espresso">
                      Số bàn <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      maxLength={20}
                      required
                      placeholder="VD: B05"
                      className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-espresso">
                      Phương thức thanh toán
                    </label>
                    <select
                      value={dineInPayment}
                      onChange={(e) =>
                        setDineInPayment(e.target.value as 'CASH' | 'BANK_TRANSFER')
                      }
                      className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
                    >
                      <option value="CASH">Tiền mặt (CASH)</option>
                      <option value="BANK_TRANSFER">Chuyển khoản ngân hàng (BANK_TRANSFER)</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-espresso">
                      Tên người nhận <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      maxLength={150}
                      required
                      placeholder="Nguyễn Văn An"
                      className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-espresso">
                      Số điện thoại giao hàng <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      value={shippingPhone}
                      onChange={(e) => setShippingPhone(e.target.value)}
                      maxLength={20}
                      required
                      placeholder="0900000001"
                      className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-espresso">
                      Địa chỉ giao hàng <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      maxLength={500}
                      rows={2}
                      required
                      placeholder="Số nhà, tên đường, phường/xã, quận/huyện…"
                      className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-espresso">
                      Phương thức thanh toán
                    </label>
                    <select
                      value={deliveryPayment}
                      onChange={(e) =>
                        setDeliveryPayment(e.target.value as 'COD' | 'BANK_TRANSFER')
                      }
                      className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
                    >
                      <option value="COD">Thanh toán khi nhận hàng (COD)</option>
                      <option value="BANK_TRANSFER">Chuyển khoản ngân hàng (BANK_TRANSFER)</option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium text-espresso">
                  Ghi chú đơn hàng (tuỳ chọn)
                </label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  rows={2}
                  placeholder="VD: Ít cay, không hành…"
                  className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
                />
              </div>

              <div className="space-y-1.5 border-t border-warm-border pt-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium text-muted">Tạm tính (ở máy khách)</span>
                  <span className="text-xl font-bold text-terracotta-dark">
                    {formatVnd(subtotal)}
                  </span>
                </div>
                <p className="text-xs text-muted">
                  Giá chính thức và tổng tiền sẽ được tính lại từ máy chủ tại thời điểm đặt đơn.
                </p>
              </div>

              <button
                type="submit"
                disabled={placingOrder}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-terracotta-dark disabled:opacity-60"
              >
                {placingOrder && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{placingOrder ? 'Đang gửi đơn…' : 'Đặt đơn ngay'}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
