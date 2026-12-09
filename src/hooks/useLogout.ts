import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { logout } from '@/api/auth';
import { authStore } from '@/stores/authStore';
import { clearLoginNotice } from '@/utils/socialAuth';

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logout,
    onSettled: () => {
      authStore.getState().clearAccessToken();
      clearLoginNotice();
      queryClient.clear();
      router.replace('/login');
    },
  });
}
