import { useMutation } from '@tanstack/react-query';
import { logout } from '@/api/auth';
import { ApiError } from '@/api/client';
import { useClearSession } from '@/hooks/useClearSession';

const isRetryable = (error: Error) =>
  error instanceof ApiError && (error.status === 0 || error.status >= 500);

export function useLogout() {
  const clearSession = useClearSession();

  return useMutation({
    mutationFn: logout,
    onSuccess: clearSession,
    onError: (error) => {
      if (!isRetryable(error)) clearSession();
    },
  });
}
