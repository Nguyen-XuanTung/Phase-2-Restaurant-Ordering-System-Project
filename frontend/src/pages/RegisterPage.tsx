import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, UserPlus } from 'lucide-react';
import { register as registerApi } from '../api/auth';
import { ApiErrorAlert } from '../components/ApiErrorAlert';

const PHONE_REGEX = /^(?:0[0-9]{9}|\+[1-9][0-9]{7,14})$/;

export function RegisterPage() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setClientError(null);
    setError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName) {
      setClientError('Vui lòng nhập họ và tên.');
      return;
    }
    if (!trimmedEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmedEmail)) {
      setClientError('Địa chỉ email không hợp lệ.');
      return;
    }
    if (!PHONE_REGEX.test(trimmedPhone)) {
      setClientError('Số điện thoại phải dạng 0 + 9 chữ số (VD: 0900000001) hoặc +<8–15 chữ số>.');
      return;
    }
    if (password.length < 8 || password.length > 72) {
      setClientError('Mật khẩu phải dài từ 8 đến 72 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      setClientError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setSubmitting(true);
    try {
      const account = await registerApi({
        fullName: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        password,
        confirmPassword,
      });
      // Backend không trả JWT khi đăng ký -> chuyển sang màn đăng nhập
      navigate('/login', {
        replace: true,
        state: { registered: true, email: account.email },
      });
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-4 sm:py-8">
      <div className="rounded-2xl border border-warm-border bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta-light text-terracotta">
            <UserPlus className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-espresso">Tạo tài khoản khách hàng</h1>
          <p className="mt-1 text-sm text-muted">Đăng ký nhanh để thêm món và theo dõi đơn hàng</p>
        </div>

        {clientError && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            {clientError}
          </div>
        )}

        {error !== null && <ApiErrorAlert error={error} className="mb-4" />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="mb-1 block text-sm font-medium text-espresso">
              Họ và tên <span className="text-rose-500">*</span>
            </label>
            <input
              id="reg-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              maxLength={150}
              required
              placeholder="Nguyễn Văn An"
              className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1 block text-sm font-medium text-espresso">
              Email <span className="text-rose-500">*</span>
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="customer@example.com"
              className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
            />
          </div>

          <div>
            <label htmlFor="reg-phone" className="mb-1 block text-sm font-medium text-espresso">
              Số điện thoại <span className="text-rose-500">*</span>
            </label>
            <input
              id="reg-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              placeholder="0900000001"
              className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
            />
            <p className="mt-1 text-xs text-muted">
              Định dạng: 0 + 9 chữ số hoặc mã quốc tế +8–15 chữ số.
            </p>
          </div>

          <div>
            <label htmlFor="reg-pass" className="mb-1 block text-sm font-medium text-espresso">
              Mật khẩu <span className="text-rose-500">*</span>
            </label>
            <input
              id="reg-pass"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              maxLength={72}
              required
              placeholder="8–72 ký tự"
              className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
            />
          </div>

          <div>
            <label htmlFor="reg-confirm" className="mb-1 block text-sm font-medium text-espresso">
              Xác nhận mật khẩu <span className="text-rose-500">*</span>
            </label>
            <input
              id="reg-confirm"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              maxLength={72}
              required
              placeholder="Nhập lại mật khẩu"
              className="w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-terracotta focus:ring-2 focus:ring-terracotta/15"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-terracotta-dark disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{submitting ? 'Đang tạo tài khoản…' : 'Đăng ký'}</span>
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          Đã có tài khoản?{' '}
          <Link to="/login" className="font-semibold text-terracotta hover:text-terracotta-dark">
            Đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
}
