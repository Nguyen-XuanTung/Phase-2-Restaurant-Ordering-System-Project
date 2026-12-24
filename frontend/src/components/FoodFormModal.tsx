import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, RefreshCw, X } from 'lucide-react';
import { ApiClientError } from '../api/client';
import { createFood, getFoodById, updateFood } from '../api/foods';
import type { Food, FoodStatus } from '../api/types';
import { CATEGORIES } from '../constants/categories';
import { ApiErrorAlert } from './ApiErrorAlert';

interface FoodFormModalProps {
  mode: 'create' | 'edit';
  initialFood?: Food;
  onClose: () => void;
  onSaved: (food: Food) => void;
}

export function FoodFormModal({ mode, initialFood, onClose, onSaved }: FoodFormModalProps) {
  const [categoryId, setCategoryId] = useState<number>(initialFood?.categoryId ?? 1);
  const [name, setName] = useState(initialFood?.name ?? '');
  const [description, setDescription] = useState(initialFood?.description ?? '');
  const [price, setPrice] = useState(initialFood ? String(initialFood.price) : '');
  const [imageUrl, setImageUrl] = useState(initialFood?.imageUrl ?? '');
  const [stockQuantity, setStockQuantity] = useState(
    initialFood ? String(initialFood.stockQuantity) : '20',
  );
  const [status, setStatus] = useState<FoodStatus>(initialFood?.status ?? 'ACTIVE');
  const [expectedVersion, setExpectedVersion] = useState<number | null>(
    initialFood?.version ?? null,
  );

  const [loadingLatest, setLoadingLatest] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [conflictDetected, setConflictDetected] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const applyFoodToForm = (food: Food) => {
    setCategoryId(food.categoryId);
    setName(food.name);
    setDescription(food.description ?? '');
    setPrice(String(food.price));
    setImageUrl(food.imageUrl ?? '');
    setStockQuantity(String(food.stockQuantity));
    setStatus(food.status);
    setExpectedVersion(food.version);
  };

  const reloadLatest = async () => {
    if (mode !== 'edit' || !initialFood) return;
    setLoadingLatest(true);
    setError(null);
    setConflictDetected(false);
    try {
      const fresh = await getFoodById(initialFood.id, true);
      applyFoodToForm(fresh);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingLatest(false);
    }
  };

  useEffect(() => {
    if (mode === 'edit' && initialFood) {
      void reloadLatest();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initialFood?.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setError(null);
    setConflictDetected(false);

    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length > 150) {
      setValidationError('Tên món phải từ 1 đến 150 ký tự.');
      return;
    }

    const parsedPrice = Number(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setValidationError('Giá bán phải là số lớn hơn 0.');
      return;
    }

    const parsedStock = Number(stockQuantity);
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setValidationError('Tồn kho phải là số nguyên không âm.');
      return;
    }

    if (mode === 'edit') {
      if (!initialFood) return;
      if (expectedVersion === null) {
        setValidationError(
          'Chưa có thông tin phiên bản (expectedVersion). Vui lòng tải lại dữ liệu món.',
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const descValue = description.trim() ? description : null;
      const imgValue = imageUrl.trim() ? imageUrl.trim() : null;

      let saved: Food;
      if (mode === 'create') {
        saved = await createFood({
          categoryId,
          name: trimmedName,
          description: descValue,
          price: parsedPrice,
          imageUrl: imgValue,
          stockQuantity: parsedStock,
          status,
        });
      } else {
        saved = await updateFood(initialFood!.id, {
          categoryId,
          name: trimmedName,
          description: descValue,
          price: parsedPrice,
          imageUrl: imgValue,
          stockQuantity: parsedStock,
          status,
          expectedVersion: expectedVersion!,
        });
      }

      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'CONCURRENCY_CONFLICT') {
        setConflictDetected(true);
      }
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'create' ? 'Thêm món mới' : 'Chỉnh sửa món ăn'}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-warm-border bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-warm-border bg-white px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-espresso">
              {mode === 'create' ? 'Thêm món ăn mới' : `Chỉnh sửa món #${initialFood?.id}`}
            </h2>
            {mode === 'edit' && expectedVersion !== null && (
              <span className="rounded-full border border-warm-border bg-cream px-2 py-0.5 font-mono text-xs font-medium text-muted">
                v{expectedVersion}
              </span>
            )}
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

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {loadingLatest && (
            <div className="flex items-center gap-2 rounded-xl border border-warm-border bg-cream px-3.5 py-2.5 text-xs text-muted">
              <Loader2 className="h-4 w-4 animate-spin text-terracotta" />
              Đang tải phiên bản mới nhất của món ăn…
            </div>
          )}

          {conflictDetected && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900">
              <p className="font-semibold">Dữ liệu đã bị cập nhật ở nơi khác (409 Conflict)</p>
              <p className="mt-1 text-xs text-amber-800">
                Vui lòng tải lại phiên bản mới nhất để tránh ghi đè thay đổi của người khác.
              </p>
              <button
                type="button"
                onClick={() => void reloadLatest()}
                disabled={loadingLatest}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-800 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingLatest ? 'animate-spin' : ''}`} />
                Tải lại món mới nhất
              </button>
            </div>
          )}

          {validationError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              {validationError}
            </div>
          )}

          {error !== null && <ApiErrorAlert error={error} />}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-espresso">
                Tên món <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={150}
                required
                placeholder="VD: Phở bò tái"
                className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-espresso">
                Danh mục <span className="text-rose-500">*</span>
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
                className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.id} — {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-espresso">
                Giá bán (VND) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                min={1}
                step="any"
                required
                placeholder="65000"
                className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-espresso">
                Số lượng tồn kho <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                value={stockQuantity}
                onChange={(e) => setStockQuantity(e.target.value)}
                min={0}
                step={1}
                required
                className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-espresso">Trạng thái bán</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as FoodStatus)}
                className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
              >
                <option value="ACTIVE">Đang bán (ACTIVE)</option>
                <option value="INACTIVE">Ngừng bán (INACTIVE)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-espresso">Mô tả món</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Để trống nếu muốn xóa mô tả cũ"
                className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
              />
              <p className="mt-1 text-xs text-muted">
                Lưu ý: để trống mô tả hoặc URL ảnh khi cập nhật sẽ gửi <code>null</code> và xóa giá
                trị cũ.
              </p>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-espresso">
                Đường dẫn ảnh (imageUrl)
              </label>
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                maxLength={2048}
                placeholder="https://..."
                className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-warm-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-warm-border bg-cream px-4 py-2.5 text-sm font-semibold text-espresso transition hover:bg-sand"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || loadingLatest}
              className="inline-flex items-center gap-2 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-terracotta-dark disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{mode === 'create' ? 'Tạo món ăn' : 'Lưu thay đổi'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
