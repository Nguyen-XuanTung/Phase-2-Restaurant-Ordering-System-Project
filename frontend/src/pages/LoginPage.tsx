import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, Info, KeyRound, Loader2, LogIn } from 'lucide-react';
import { ApiErrorAlert } from '../components/ApiErrorAlert';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../constants/categories';
import { useAuth } from '../context/AuthContext';
import { getDefaultRouteForRole } from '../utils/orders';

interface LoginLocationState {
  from?: string;
  registered?: boolean;
  email?: string;
}

export function LoginPage() {
  const { login, isAuthenticated, user, sessionMessage, clearSessionMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LoginLocationState | null) ?? null;

  const [email, setEmail] = useState(state?.email ?? '');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [clientError, setClientError] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getDefaultRouteForRole(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleQuickFill = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
    setClientError(null);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setClientError(null);
    clearSessionMessage();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setClientError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    if (!password) {
      setClientError('Vui lòng nhập mật khẩu.');
      return;
    }

    setSubmitting(true);
    try {
      const account = await login(trimmedEmail, password);
      const target =
        account.role === 'CUSTOMER' && state?.from && !state.from.startsWith('/admin') && !state.from.startsWith('/staff')
          ? state.from
          : getDefaultRouteForRole(account.role);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-5 py-4 sm:py-8">
      <div className="rounded-2xl border border-warm-border bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta-light text-terracotta">
            <LogIn className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-espresso">Đăng nhập ByteMe</h1>
          <p className="mt-1 text-sm text-muted">Đăng nhập để đặt món hoặc quản lý hệ thống</p>
        </div>

        {state?.registered && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>Đăng ký tài khoản thành công! Vui lòng đăng nhập để tiếp tục.</span>
          </div>
        )}

        {sessionMessage && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>{sessionMessage}</span>
          </div>
        )}

        {clientError && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            {clientError}
          </div>
        )}

        {error !== null && <ApiErrorAlert error={error} className="mb-4" />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1 block text-sm font-medium text-espresso">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1 block text-sm font-medium text-espresso"
            >
              Mật khẩu
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
              required
              className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-terracotta-dark disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{submitting ? 'Đang đăng nhập…' : 'Đăng nhập'}</span>
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          Chưa có tài khoản?{' '}
          <Link to="/register" className="font-semibold text-terracotta hover:text-terracotta-dark">
            Đăng ký ngay
          </Link>
        </p>
      </div>

      {/* Demo Accounts Quick-Fill Box */}
      <div className="rounded-2xl border border-warm-border bg-cream/90 p-4">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-espresso uppercase tracking-wide">
            <KeyRound className="h-3.5 w-3.5 text-terracotta" />
            <span>Tài khoản demo</span>
          </div>
          <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-muted border border-warm-border">
            {DEMO_PASSWORD}
          </span>
        </div>
        <div className="space-y-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => handleQuickFill(acc.email)}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-warm-border bg-white px-3 py-2 text-left text-xs transition hover:border-terracotta/50 hover:bg-terracotta-light/40"
            >
              <div className="min-w-0">
                <div className="font-semibold text-espresso">{acc.label}</div>
                <div className="truncate font-mono text-[11px] text-muted">{acc.email}</div>
              </div>
              <span className="shrink-0 rounded-lg bg-sand px-2 py-1 text-[11px] font-semibold text-espresso">
                Điền nhanh
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
