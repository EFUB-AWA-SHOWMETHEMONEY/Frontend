import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { authStore } from '@/stores/authStore';
import { clearLoginNotice } from '@/utils/socialAuth';

export function useClearSession() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return () => {
    authStore.getState().clearAccessToken();
    clearLoginNotice();
    queryClient.clear();
    router.replace('/login');
  };
}
