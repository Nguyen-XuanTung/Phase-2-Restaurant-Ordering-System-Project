import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Ban,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { deleteFood, getFoodById, getFoods } from '../api/foods';
import type { Food } from '../api/types';
import { ApiErrorAlert } from '../components/ApiErrorAlert';
import { FoodFormModal } from '../components/FoodFormModal';
import { FoodImage } from '../components/FoodImage';
import { CATEGORIES, getCategoryName } from '../constants/categories';
import { useToast } from '../context/ToastContext';
import { formatVnd } from '../utils/format';

export function AdminFoodsPage() {
  const { showToast } = useToast();

  const [categoryFilter, setCategoryFilter] = useState<number | undefined>(undefined);
  const [foods, setFoods] = useState<Food[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Lookup by ID state (includes INACTIVE foods for ADMIN)
  const [lookupInput, setLookupInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<unknown>(null);
  const [lookupResult, setLookupResult] = useState<Food | null>(null);

  // Modal state
  const [modalState, setModalState] = useState<{
    mode: 'create' | 'edit';
    food?: Food;
  } | null>(null);

  const loadFoods = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await getFoods(categoryFilter);
      setFoods(list);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [categoryFilter]);

  useEffect(() => {
    void loadFoods();
  }, [loadFoods]);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    const id = Number(lookupInput.trim());
    if (!Number.isInteger(id) || id <= 0) {
      setLookupError(new Error('Vui lòng nhập ID món ăn hợp lệ (số nguyên dương).'));
      setLookupResult(null);
      return;
    }

    setLookupLoading(true);
    setLookupError(null);
    setLookupResult(null);
    try {
      const food = await getFoodById(id, true);
      setLookupResult(food);
    } catch (err) {
      setLookupError(err);
    } finally {
      setLookupLoading(false);
    }
  };

  const handleDelete = async (food: Food) => {
    if (
      !window.confirm(
        `Ngừng bán món "${food.name}" (#${food.id})? Món sẽ chuyển sang trạng thái INACTIVE.`,
      )
    ) {
      return;
    }

    setDeletingId(food.id);
    setError(null);
    try {
      await deleteFood(food.id);
      showToast('success', `Đã ngừng bán món "${food.name}".`);
      if (lookupResult?.id === food.id) {
        const refreshed = await getFoodById(food.id, true).catch(() => null);
        setLookupResult(refreshed);
      }
      await loadFoods();
    } catch (err) {
      setError(err);
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaved = (saved: Food) => {
    showToast(
      'success',
      modalState?.mode === 'create'
        ? `Đã thêm món "${saved.name}" (#${saved.id}).`
        : `Đã cập nhật món "${saved.name}" (v${saved.version ?? '?'}).`,
    );
    setModalState(null);
    if (lookupResult?.id === saved.id) {
      setLookupResult(saved);
    }
    void loadFoods();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-espresso">Quản lý thực đơn</h1>
          <p className="mt-0.5 text-sm text-muted">
            Thêm mới, cập nhật giá/tồn kho (có kiểm tra phiên bản expectedVersion) và ngừng bán món.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadFoods()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-warm-border bg-white px-3.5 py-2 text-sm font-medium text-espresso transition hover:bg-sand disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
          <button
            type="button"
            onClick={() => setModalState({ mode: 'create' })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-terracotta-dark"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm món</span>
          </button>
        </div>
      </div>

      {/* Lookup food by ID (to inspect & reactivate INACTIVE items) */}
      <section className="rounded-2xl border border-warm-border bg-white p-5 shadow-xs">
        <div className="mb-3">
          <h2 className="text-base font-bold text-espresso">
            Tra cứu món theo ID (bao gồm món ngừng bán)
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Vì backend chưa có API liệt kê món <code>INACTIVE</code>, hãy nhập ID để xem, nhập lại
            tồn kho và mở bán lại (ví dụ thử ID <strong>12</strong> — Bánh flan).
          </p>
        </div>

        <form onSubmit={handleLookup} className="flex flex-wrap gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="number"
              min={1}
              step={1}
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="Nhập ID món (VD: 12)"
              className="w-full rounded-xl border border-warm-border bg-cream py-2 pr-3 pl-10 text-sm outline-none transition focus:border-terracotta focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={lookupLoading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-espresso px-4 py-2 text-sm font-semibold text-white transition hover:bg-espresso/90 disabled:opacity-60"
          >
            {lookupLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Tra cứu</span>
          </button>
          {lookupResult && (
            <button
              type="button"
              onClick={() => {
                setLookupResult(null);
                setLookupError(null);
                setLookupInput('');
              }}
              className="rounded-xl border border-warm-border px-3 py-2 text-xs font-medium text-muted hover:bg-sand hover:text-espresso"
            >
              Xóa kết quả
            </button>
          )}
        </form>

        {lookupError !== null && <ApiErrorAlert error={lookupError} className="mt-3" />}

        {lookupResult && (
          <div className="mt-4 flex flex-col gap-4 rounded-xl border border-warm-border bg-cream/70 p-4 sm:flex-row sm:items-center">
            <FoodImage
              src={lookupResult.imageUrl}
              alt={lookupResult.name}
              categoryId={lookupResult.categoryId}
              className="h-16 w-16 shrink-0 rounded-xl"
            />
            <div className="min-w-0 flex-1 space-y-1 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-muted">#{lookupResult.id}</span>
                <h3 className="font-bold text-espresso">{lookupResult.name}</h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    lookupResult.status === 'ACTIVE'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {lookupResult.status}
                </span>
                {lookupResult.version !== null && (
                  <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-muted border border-warm-border">
                    v{lookupResult.version}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted">
                {getCategoryName(lookupResult.categoryId)} •{' '}
                <strong className="text-espresso">{formatVnd(lookupResult.price)}</strong> • Tồn
                kho: <strong className="text-espresso">{lookupResult.stockQuantity}</strong>
              </p>
              {lookupResult.description && (
                <p className="text-xs text-muted">{lookupResult.description}</p>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setModalState({ mode: 'edit', food: lookupResult })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-terracotta-dark"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>
                  {lookupResult.status === 'INACTIVE' ? 'Sửa / Mở bán lại' : 'Sửa món'}
                </span>
              </button>
              {lookupResult.status === 'ACTIVE' && (
                <button
                  type="button"
                  onClick={() => void handleDelete(lookupResult)}
                  disabled={deletingId === lookupResult.id}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                >
                  <Ban className="h-3.5 w-3.5" />
                  <span>Ngừng bán</span>
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Active foods table */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-espresso">Món đang bán (ACTIVE)</h2>
            <span className="rounded-full bg-sand px-2.5 py-0.5 text-xs font-semibold text-espresso">
              {foods.length} món
            </span>
          </div>

          <select
            value={categoryFilter ?? ''}
            onChange={(e) =>
              setCategoryFilter(e.target.value ? Number(e.target.value) : undefined)
            }
            className="rounded-xl border border-warm-border bg-white px-3 py-2 text-sm outline-none transition focus:border-terracotta"
          >
            <option value="">Tất cả danh mục</option>
            {CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.id} — {cat.name}
              </option>
            ))}
          </select>
        </div>

        {error !== null && <ApiErrorAlert error={error} onDismiss={() => setError(null)} />}

        <div className="overflow-hidden rounded-2xl border border-warm-border bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-warm-border bg-cream text-xs font-semibold text-muted uppercase">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Món ăn</th>
                  <th className="px-4 py-3">Danh mục</th>
                  <th className="px-4 py-3 text-right">Giá bán</th>
                  <th className="px-4 py-3 text-center">Tồn kho</th>
                  <th className="px-4 py-3 text-center">Phiên bản</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-warm-border">
                {loading && foods.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-muted">
                      <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-terracotta" />
                      Đang tải thực đơn…
                    </td>
                  </tr>
                ) : foods.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-muted">
                      Chưa có món đang bán nào trong danh mục này.
                    </td>
                  </tr>
                ) : (
                  foods.map((food) => (
                    <tr key={food.id} className="transition hover:bg-cream/50">
                      <td className="px-4 py-3 font-mono text-xs text-muted">#{food.id}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <FoodImage
                            src={food.imageUrl}
                            alt={food.name}
                            categoryId={food.categoryId}
                            className="h-10 w-10 shrink-0 rounded-lg"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-espresso">{food.name}</div>
                            {food.description && (
                              <div className="max-w-xs truncate text-xs text-muted">
                                {food.description}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-muted">
                        {getCategoryName(food.categoryId)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-espresso">
                        {formatVnd(food.price)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            food.stockQuantity === 0
                              ? 'bg-rose-100 text-rose-700'
                              : food.stockQuantity <= 10
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {food.stockQuantity}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-xs text-muted">
                        {food.version !== null ? `v${food.version}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setModalState({ mode: 'edit', food })}
                            className="inline-flex items-center gap-1 rounded-lg border border-warm-border bg-cream px-2.5 py-1.5 text-xs font-semibold text-espresso transition hover:bg-sand"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(food)}
                            disabled={deletingId === food.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                          >
                            {deletingId === food.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Ban className="h-3.5 w-3.5" />
                            )}
                            Ngừng bán
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {modalState && (
        <FoodFormModal
          mode={modalState.mode}
          initialFood={modalState.food}
          onClose={() => setModalState(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
