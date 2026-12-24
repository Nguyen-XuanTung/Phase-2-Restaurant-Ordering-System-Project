import { AlertTriangle, X } from 'lucide-react';
import { ApiClientError } from '../api/client';
import { getErrorHint } from '../utils/errors';

interface ApiErrorAlertProps {
  error: unknown;
  onDismiss?: () => void;
  className?: string;
}

export function ApiErrorAlert({ error, onDismiss, className = '' }: ApiErrorAlertProps) {
  if (!error) return null;

  const isClientError = error instanceof ApiClientError;
  const code = isClientError ? error.code : undefined;
  const message = isClientError
    ? error.message
    : error instanceof Error
      ? error.message
      : 'Đã xảy ra lỗi không mong muốn.';
  const fieldErrors = isClientError ? error.fieldErrors : [];
  const retryAfter = isClientError ? error.retryAfter : undefined;
  const hint = getErrorHint(code);

  const showHint = hint && hint !== message;

  return (
    <div
      className={`rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-900 ${className}`}
      role="alert"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        <div className="min-w-0 flex-1 space-y-1 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">{message}</p>
            {code && (
              <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-rose-800">
                {code}
              </span>
            )}
          </div>
          {showHint && <p className="text-rose-800/90">{hint}</p>}
          {retryAfter !== undefined && retryAfter > 0 && (
            <p className="text-xs font-medium text-rose-700">
              Vui lòng thử lại sau khoảng {retryAfter} giây.
            </p>
          )}
          {fieldErrors.length > 0 && (
            <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-rose-800">
              {fieldErrors.map((fe, idx) => (
                <li key={`${fe.field}-${idx}`}>
                  <span className="font-medium">{fe.field}</span>: {fe.message}
                </li>
              ))}
            </ul>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="rounded p-0.5 text-rose-600 transition hover:bg-rose-100"
            aria-label="Đóng lỗi"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
