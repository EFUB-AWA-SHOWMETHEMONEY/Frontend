import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { authStore } from '@/stores/authStore';
import { clearMemberData } from '@/utils/session';
import { clearLoginNotice } from '@/utils/socialAuth';

export function useClearSession() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return () => {
    authStore.getState().clearAccessToken();
    clearMemberData();
    clearLoginNotice();
    queryClient.clear();
    router.replace('/login');
  };
}
