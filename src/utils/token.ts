import { authStore } from '@/stores/authStore';

export function getAccessToken(): string | null {
  return authStore.getState().accessToken;
}
