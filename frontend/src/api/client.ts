import type { ApiError, FieldError } from './types';

const DEFAULT_TIMEOUT_MS = 180_000; // 3 phút để chịu được cold-start Render free-tier
const COLD_START_THRESHOLD_MS = 3_500;

const API_BASE_URL =
  import.meta.env.VITE_USE_DIRECT_API === 'true' && import.meta.env.VITE_API_TARGET
    ? String(import.meta.env.VITE_API_TARGET).replace(/\/+$/, '')
    : '';

export class ApiClientError extends Error implements ApiError {
  status: number;
  code: string;
  path: string;
  fieldErrors: FieldError[];
  retryAfter?: number;
  isNetworkError: boolean;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    path: string;
    fieldErrors?: FieldError[];
    retryAfter?: number;
    isNetworkError?: boolean;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.status = params.status;
    this.code = params.code;
    this.path = params.path;
    this.fieldErrors = params.fieldErrors ?? [];
    this.retryAfter = params.retryAfter;
    this.isNetworkError = Boolean(params.isNetworkError);
  }
}

type TokenProvider = () => string | null;
type UnauthorizedHandler = () => void;

let tokenProvider: TokenProvider = () => null;
let unauthorizedHandler: UnauthorizedHandler = () => {};

export function setTokenProvider(provider: TokenProvider): void {
  tokenProvider = provider;
}

export function setUnauthorizedHandler(handler: UnauthorizedHandler): void {
  unauthorizedHandler = handler;
}

export interface ColdStartState {
  isWaking: boolean;
  startedAt: number | null;
}

type ColdStartListener = (state: ColdStartState) => void;

const coldStartListeners = new Set<ColdStartListener>();
const slowRequests = new Map<number, number>();
let nextRequestId = 1;
let currentColdStart: ColdStartState = { isWaking: false, startedAt: null };

function emitColdStart(): void {
  if (slowRequests.size === 0) {
    if (currentColdStart.isWaking) {
      currentColdStart = { isWaking: false, startedAt: null };
      coldStartListeners.forEach((listener) => listener(currentColdStart));
    }
    return;
  }

  let earliest = Number.POSITIVE_INFINITY;
  slowRequests.forEach((startedAt) => {
    if (startedAt < earliest) earliest = startedAt;
  });

  if (!currentColdStart.isWaking || currentColdStart.startedAt !== earliest) {
    currentColdStart = { isWaking: true, startedAt: earliest };
    coldStartListeners.forEach((listener) => listener(currentColdStart));
  }
}

export function subscribeColdStart(listener: ColdStartListener): () => void {
  coldStartListeners.add(listener);
  listener(currentColdStart);
  return () => {
    coldStartListeners.delete(listener);
  };
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /**
   * CHỈ đặt true khi endpoint cần xác thực (hoặc ADMIN gọi GET /api/foods/{id}).
   * Không bao giờ gửi Authorization vào API public GET /api/foods vì backend trả 401 nếu token sai/hết hạn.
   */
  auth?: boolean;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    auth = false,
    headers: extraHeaders,
    signal: externalSignal,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = options;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...extraHeaders,
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = tokenProvider();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const controller = new AbortController();
  let timedOut = false;

  const timeoutId = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      window.clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const requestId = nextRequestId++;
  const startedAt = Date.now();
  const coldStartTimer = window.setTimeout(() => {
    slowRequests.set(requestId, startedAt);
    emitColdStart();
  }, COLD_START_THRESHOLD_MS);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (!response.ok) {
      const retryAfterRaw = response.headers.get('Retry-After');
      const retryAfter = retryAfterRaw ? Number.parseInt(retryAfterRaw, 10) : undefined;

      let parsed: Partial<ApiError> | null = null;
      const contentType = response.headers.get('Content-Type') ?? '';
      if (contentType.includes('application/json')) {
        try {
          parsed = (await response.json()) as Partial<ApiError>;
        } catch {
          parsed = null;
        }
      }

      if (response.status === 401 && auth) {
        unauthorizedHandler();
      }

      throw new ApiClientError({
        status: parsed?.status ?? response.status,
        code: parsed?.code ?? (response.status === 401 ? 'UNAUTHENTICATED' : 'HTTP_ERROR'),
        message:
          parsed?.message ??
          (response.status === 401
            ? 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.'
            : `Yêu cầu thất bại (HTTP ${response.status}).`),
        path: parsed?.path ?? path,
        fieldErrors: Array.isArray(parsed?.fieldErrors) ? parsed.fieldErrors : [],
        retryAfter: Number.isFinite(retryAfter) ? retryAfter : undefined,
      });
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers.get('Content-Type') ?? '';
    if (!contentType.includes('application/json')) {
      return undefined as T;
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }

    if (timedOut) {
      throw new ApiClientError({
        status: 0,
        code: 'TIMEOUT',
        message:
          'Máy chủ phản hồi quá lâu (có thể đang khởi động trên Render). Vui lòng thử lại sau ít giây.',
        path,
        isNetworkError: true,
      });
    }

    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }

    throw new ApiClientError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng hoặc thử lại sau.',
      path,
      isNetworkError: true,
    });
  } finally {
    window.clearTimeout(timeoutId);
    window.clearTimeout(coldStartTimer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
    slowRequests.delete(requestId);
    emitColdStart();
  }
}
