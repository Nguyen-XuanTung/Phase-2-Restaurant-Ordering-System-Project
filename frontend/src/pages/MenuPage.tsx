import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, RefreshCw, Search, ShoppingBag, X } from 'lucide-react';
import { getFoods, searchFoods } from '../api/foods';
import type { Food } from '../api/types';
import { ApiErrorAlert } from '../components/ApiErrorAlert';
import { FoodImage } from '../components/FoodImage';
import { CATEGORIES, getCategoryName } from '../constants/categories';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatVnd } from '../utils/format';

export function MenuPage() {
  const { user, isAuthenticated } = useAuth();
  const { addItem } = useCart();
  const { showToast } = useToast();

  const isCustomer = isAuthenticated && user?.role === 'CUSTOMER';

  const [selectedCategory, setSelectedCategory] = useState<number | undefined>(undefined);
  const [searchInput, setSearchInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');

  const [foods, setFoods] = useState<Food[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [addingId, setAddingId] = useState<number | null>(null);

  const loadFoods = useCallback(async (categoryId: number | undefined, query: string) => {
    setLoading(true);
    setError(null);
    try {
      const trimmed = query.trim();
      const data = trimmed
        ? await searchFoods(trimmed, categoryId)
        : await getFoods(categoryId);
      setFoods(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFoods(selectedCategory, activeQuery);
  }, [selectedCategory, activeQuery, loadFoods]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (trimmed.length > 100) {
      showToast('error', 'Từ khóa tìm kiếm tối đa 100 ký tự.');
      return;
    }
    setActiveQuery(trimmed);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setActiveQuery('');
  };

  const handleAddToCart = async (food: Food) => {
    if (!isCustomer || food.stockQuantity === 0) return;
    setAddingId(food.id);
    try {
      await addItem(food.id, 1);
      showToast('success', `Đã thêm "${food.name}" vào giỏ hàng.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không thể thêm món vào giỏ.';
      showToast('error', message);
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero / Intro */}
      <section className="overflow-hidden rounded-2xl border border-warm-border bg-gradient-to-br from-white via-cream to-terracotta-light/60 p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <span className="inline-flex items-center rounded-full border border-terracotta/25 bg-terracotta-light px-3 py-1 text-xs font-semibold text-terracotta-dark">
              Thực đơn hôm nay
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-espresso sm:text-3xl">
              Hương vị Việt ấm nóng tại ByteMe
            </h1>
            <p className="text-sm text-muted sm:text-base">
              Chọn món yêu thích từ các danh mục truyền thống, ăn tại bàn hoặc đặt giao tận nơi.
            </p>
          </div>

          {/* Search bar */}
          <form onSubmit={handleSearchSubmit} className="flex w-full max-w-md gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                maxLength={100}
                placeholder="Tìm tên món hoặc mô tả…"
                className="w-full rounded-xl border border-warm-border bg-white py-2.5 pr-9 pl-10 text-sm text-espresso outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-muted hover:bg-sand hover:text-espresso"
                  aria-label="Xóa từ khóa"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-terracotta px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-terracotta-dark"
            >
              Tìm
            </button>
          </form>
        </div>

        {!isAuthenticated && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warm-border bg-white/80 px-4 py-2.5 text-sm">
            <span className="text-muted">
              Đăng nhập tài khoản <strong className="text-espresso">Khách hàng</strong> để thêm món
              vào giỏ và đặt đơn.
            </span>
            <Link
              to="/login"
              className="font-semibold text-terracotta transition hover:text-terracotta-dark"
            >
              Đăng nhập ngay →
            </Link>
          </div>
        )}
      </section>

      {/* Category filter pills */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory(undefined)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition ${
              selectedCategory === undefined
                ? 'bg-terracotta text-white shadow-sm'
                : 'border border-warm-border bg-white text-espresso hover:bg-sand/70'
            }`}
          >
            Tất cả
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                selectedCategory === cat.id
                  ? 'bg-terracotta text-white shadow-sm'
                  : 'border border-warm-border bg-white text-espresso hover:bg-sand/70'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void loadFoods(selectedCategory, activeQuery)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-warm-border bg-white px-3 py-2 text-xs font-medium text-muted transition hover:bg-sand hover:text-espresso disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </section>

      {/* Active search indicator */}
      {activeQuery && (
        <div className="flex items-center gap-2 text-sm text-muted">
          <span>
            Kết quả tìm kiếm cho <strong className="text-espresso">“{activeQuery}”</strong>
            {selectedCategory !== undefined && (
              <>
                {' '}
                trong danh mục{' '}
                <strong className="text-espresso">{getCategoryName(selectedCategory)}</strong>
              </>
            )}
            : <strong className="text-espresso">{foods.length}</strong> món
          </span>
          <button
            type="button"
            onClick={handleClearSearch}
            className="text-xs font-semibold text-terracotta underline-offset-2 hover:underline"
          >
            Bỏ lọc tìm kiếm
          </button>
        </div>
      )}

      {/* Error */}
      {error !== null && (
        <div className="space-y-3">
          <ApiErrorAlert error={error} />
          <button
            type="button"
            onClick={() => void loadFoods(selectedCategory, activeQuery)}
            className="inline-flex items-center gap-2 rounded-xl bg-terracotta px-4 py-2 text-sm font-semibold text-white transition hover:bg-terracotta-dark"
          >
            <RefreshCw className="h-4 w-4" />
            Thử lại
          </button>
        </div>
      )}

      {/* Loading skeletons */}
      {loading && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-warm-border bg-white"
            >
              <div className="h-44 animate-pulse bg-sand" />
              <div className="space-y-3 p-4">
                <div className="h-4 w-1/3 animate-pulse rounded bg-sand" />
                <div className="h-5 w-2/3 animate-pulse rounded bg-sand" />
                <div className="h-4 w-full animate-pulse rounded bg-sand/70" />
                <div className="h-9 w-full animate-pulse rounded-xl bg-sand" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && error === null && foods.length === 0 && (
        <div className="rounded-2xl border border-dashed border-warm-border bg-white p-12 text-center">
          <p className="text-base font-semibold text-espresso">Không tìm thấy món ăn phù hợp</p>
          <p className="mt-1 text-sm text-muted">
            Hãy thử chọn danh mục khác hoặc xóa từ khóa tìm kiếm.
          </p>
          {(activeQuery || selectedCategory !== undefined) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory(undefined);
                handleClearSearch();
              }}
              className="mt-4 rounded-xl bg-terracotta px-4 py-2 text-sm font-semibold text-white transition hover:bg-terracotta-dark"
            >
              Xem toàn bộ thực đơn
            </button>
          )}
        </div>
      )}

      {/* Food grid */}
      {!loading && foods.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {foods.map((food) => {
            const outOfStock = food.stockQuantity === 0;
            const isAdding = addingId === food.id;

            return (
              <article
                key={food.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-warm-border bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative h-44 w-full overflow-hidden bg-sand">
                  <FoodImage
                    src={food.imageUrl}
                    alt={food.name}
                    categoryId={food.categoryId}
                    className="h-full w-full transition duration-300 group-hover:scale-105"
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-espresso shadow-xs backdrop-blur-xs">
                    {getCategoryName(food.categoryId)}
                  </span>
                  {outOfStock && (
                    <span className="absolute top-3 right-3 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs">
                      Hết phần
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-bold text-espresso">{food.name}</h2>
                    <span className="shrink-0 text-base font-bold text-terracotta-dark">
                      {formatVnd(food.price)}
                    </span>
                  </div>

                  <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-muted">
                    {food.description || 'Món ngon được chuẩn bị tươi mới mỗi ngày tại ByteMe.'}
                  </p>

                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-warm-border/70 pt-3">
                    <span
                      className={`text-xs font-semibold ${
                        outOfStock
                          ? 'text-rose-600'
                          : food.stockQuantity <= 10
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                      }`}
                    >
                      {outOfStock ? 'Hết phần' : `Còn ${food.stockQuantity} phần`}
                    </span>

                    {isCustomer && (
                      <button
                        type="button"
                        onClick={() => void handleAddToCart(food)}
                        disabled={outOfStock || isAdding}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-terracotta-dark disabled:cursor-not-allowed disabled:bg-sand disabled:text-muted"
                      >
                        {isAdding ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ShoppingBag className="h-3.5 w-3.5" />
                        )}
                        <span>{outOfStock ? 'Hết phần' : 'Thêm vào giỏ'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
