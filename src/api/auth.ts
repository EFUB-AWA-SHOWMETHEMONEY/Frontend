import { api } from '@/api/client';
import type {
  AuthTokenResponse,
  LoginRequest,
  ReissueResponse,
  SignupRequest,
  SocialSignupRequest,
} from '@/types/auth';

export function signup(body: SignupRequest): Promise<AuthTokenResponse> {
  return api.post<AuthTokenResponse>('/api/auth/signup', body);
}

export function login(body: LoginRequest): Promise<AuthTokenResponse> {
  return api.post<AuthTokenResponse>('/api/auth/login', body);
}

export function reissue(): Promise<ReissueResponse> {
  return api.post<ReissueResponse>('/api/auth/reissue');
}

export function logout(): Promise<null> {
  return api.post<null>('/api/auth/logout');
}

export function socialSignup(body: SocialSignupRequest): Promise<AuthTokenResponse> {
  return api.post<AuthTokenResponse>('/api/auth/social/signup', body);
}
