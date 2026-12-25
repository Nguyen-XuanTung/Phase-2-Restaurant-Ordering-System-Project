import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  LogOut,
  Menu,
  ShoppingCart,
  UtensilsCrossed,
  X,
  ChefHat,
  Settings2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { ROLE_LABELS } from '../utils/orders';

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { totalItemCount } = useCart();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive
        ? 'bg-terracotta-light text-terracotta-dark'
        : 'text-muted hover:bg-sand/70 hover:text-espresso'
    }`;

  const renderNavLinks = (onNavigate?: () => void) => (
    <>
      <NavLink to="/" end className={navLinkClass} onClick={onNavigate}>
        <UtensilsCrossed className="h-4 w-4" />
        <span>Thực đơn</span>
      </NavLink>

      {user?.role === 'CUSTOMER' && (
        <>
          <NavLink to="/cart" className={navLinkClass} onClick={onNavigate}>
            <ShoppingCart className="h-4 w-4" />
            <span>Giỏ hàng</span>
            {totalItemCount > 0 && (
              <span className="ml-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-terracotta px-1.5 py-0.5 text-[11px] font-semibold text-white">
                {totalItemCount}
              </span>
            )}
          </NavLink>
          <NavLink to="/orders" className={navLinkClass} onClick={onNavigate}>
            <ClipboardList className="h-4 w-4" />
            <span>Đơn hàng của tôi</span>
          </NavLink>
        </>
      )}

      {user?.role === 'EMPLOYEE' && (
        <NavLink to="/staff/orders" className={navLinkClass} onClick={onNavigate}>
          <ChefHat className="h-4 w-4" />
          <span>Hàng đợi đơn</span>
        </NavLink>
      )}

      {user?.role === 'ADMIN' && (
        <NavLink to="/admin/foods" className={navLinkClass} onClick={onNavigate}>
          <Settings2 className="h-4 w-4" />
          <span>Quản lý thực đơn</span>
        </NavLink>
      )}
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-warm-border bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2.5 text-espresso transition hover:opacity-85"
          onClick={() => setMobileOpen(false)}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-terracotta text-white shadow-sm">
            <UtensilsCrossed className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="block text-base font-bold tracking-tight">ByteMe</span>
            <span className="hidden text-[11px] font-medium text-muted sm:block">
              Đặt món nhà hàng
            </span>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex">{renderNavLinks()}</nav>

        {/* Desktop auth area */}
        <div className="hidden items-center gap-2 md:flex">
          {isAuthenticated && user ? (
            <>
              <div className="flex items-center gap-2 rounded-xl border border-warm-border bg-cream px-3 py-1.5">
                <div className="text-right leading-tight">
                  <div className="max-w-[160px] truncate text-xs font-semibold text-espresso">
                    {user.fullName}
                  </div>
                  <div className="text-[11px] text-muted">{ROLE_LABELS[user.role]}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-warm-border px-3 py-2 text-sm font-medium text-muted transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                <LogOut className="h-4 w-4" />
                <span>Đăng xuất</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-medium text-espresso transition hover:bg-sand"
              >
                Đăng nhập
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-terracotta px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-terracotta-dark"
              >
                Đăng ký
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu trigger */}
        <div className="flex items-center gap-2 md:hidden">
          {user?.role === 'CUSTOMER' && (
            <Link
              to="/cart"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-warm-border bg-cream text-espresso"
              aria-label="Giỏ hàng"
            >
              <ShoppingCart className="h-4 w-4" />
              {totalItemCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-terracotta px-1 text-[10px] font-bold text-white">
                  {totalItemCount}
                </span>
              )}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-warm-border bg-white text-espresso"
            aria-label="Mở menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-warm-border bg-white px-4 pt-3 pb-4 md:hidden">
          <nav className="flex flex-col gap-1">{renderNavLinks(() => setMobileOpen(false))}</nav>
          <div className="mt-3 border-t border-warm-border pt-3">
            {isAuthenticated && user ? (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-espresso">
                    {user.fullName}
                  </div>
                  <div className="text-xs text-muted">{ROLE_LABELS[user.role]}</div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-warm-border bg-cream px-3 py-2 text-center text-sm font-semibold text-espresso"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-terracotta px-3 py-2 text-center text-sm font-semibold text-white"
                >
                  Đăng ký
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
