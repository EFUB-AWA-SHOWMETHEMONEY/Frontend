import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { logout } from '@/api/auth';
import { ApiError } from '@/api/client';
import { authStore } from '@/stores/authStore';
import { clearMemberData } from '@/utils/session';
import { clearLoginNotice } from '@/utils/socialAuth';

const isRetryable = (error: Error) =>
  error instanceof ApiError && (error.status === 0 || error.status >= 500);

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const clearSession = () => {
    authStore.getState().clearAccessToken();
    clearMemberData();
    clearLoginNotice();
    queryClient.clear();
    router.replace('/login');
  };

  return useMutation({
    mutationFn: logout,
    onSuccess: clearSession,
    onError: (error) => {
      if (!isRetryable(error)) clearSession();
    },
  });
}
