import { apiRequest } from './client';
import type { LoginPayload, RegisterPayload, TokenResponse, UserAccount } from './types';

export function register(payload: RegisterPayload): Promise<UserAccount> {
  // Auth endpoint từ chối JSON field lạ — chỉ gửi đúng 5 trường.
  return apiRequest<UserAccount>('/api/auth/register', {
    method: 'POST',
    auth: false,
    body: {
      fullName: payload.fullName,
      email: payload.email,
      phone: payload.phone,
      password: payload.password,
      confirmPassword: payload.confirmPassword,
    },
  });
}

export function login(payload: LoginPayload): Promise<TokenResponse> {
  // Auth endpoint từ chối JSON field lạ — chỉ gửi đúng 2 trường.
  return apiRequest<TokenResponse>('/api/auth/token', {
    method: 'POST',
    auth: false,
    body: {
      email: payload.email,
      password: payload.password,
    },
  });
}
