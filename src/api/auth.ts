import { api } from '@/api/client';
import type { AuthTokenResponse, LoginRequest, SignupRequest } from '@/types/auth';

export function signup(body: SignupRequest): Promise<AuthTokenResponse> {
  return api.post<AuthTokenResponse>('/api/auth/signup', body);
}

export function login(body: LoginRequest): Promise<AuthTokenResponse> {
  return api.post<AuthTokenResponse>('/api/auth/login', body);
}
