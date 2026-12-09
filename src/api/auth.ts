import { api } from '@/api/client';
import type { AuthTokenResponse, SignupRequest } from '@/types/auth';

export function signup(body: SignupRequest): Promise<AuthTokenResponse> {
  return api.post<AuthTokenResponse>('/api/auth/signup', body);
}
