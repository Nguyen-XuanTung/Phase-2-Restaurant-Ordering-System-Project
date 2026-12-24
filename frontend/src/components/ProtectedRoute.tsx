import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import type { Role } from '../api/types';
import { useAuth } from '../context/AuthContext';
import { getDefaultRouteForRole, ROLE_LABELS } from '../utils/orders';

interface ProtectedRouteProps {
  allowedRoles: Role[];
  children: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    const home = getDefaultRouteForRole(user.role);
    return (
      <div className="mx-auto max-w-lg py-16">
        <div className="rounded-2xl border border-warm-border bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-espresso">Không có quyền truy cập</h1>
          <p className="mt-2 text-sm text-muted">
            Tài khoản hiện tại của bạn có vai trò{' '}
            <strong className="text-espresso">{ROLE_LABELS[user.role]}</strong> nên không thể mở
            trang này. Hệ thống phân tách quyền riêng biệt giữa Khách hàng, Nhân viên và Quản trị
            viên.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to={home}
              className="rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-terracotta-dark"
            >
              Về trang của bạn
            </Link>
            <Link
              to="/"
              className="rounded-xl border border-warm-border bg-cream px-5 py-2.5 text-sm font-semibold text-espresso transition hover:bg-sand"
            >
              Xem thực đơn
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
