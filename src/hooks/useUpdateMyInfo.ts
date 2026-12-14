import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import { updateMyInfo } from '@/api/member';
import { MY_INFO_QUERY_KEY } from '@/hooks/useMyInfo';
import { authStore } from '@/stores/authStore';
import type { MyInfoResponse } from '@/types/member';

export function useUpdateMyInfo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateMyInfo,
    onMutate: () => ({ sessionId: authStore.getState().sessionId }),
    onSuccess: (data, _variables, context) => {
      if (context.sessionId !== authStore.getState().sessionId) return;
      queryClient.setQueryData<MyInfoResponse>(MY_INFO_QUERY_KEY, (current) => ({
        ...current,
        ...data,
      }));
    },
  });
}

export const isDuplicateNicknameError = (error: Error | null) =>
  error instanceof ApiError && error.errorCode === 'DUPLICATE_NICKNAME';
