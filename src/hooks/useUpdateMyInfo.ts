import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import { updateMyInfo } from '@/api/member';
import { MY_INFO_QUERY_KEY } from '@/hooks/useMyInfo';

export function useUpdateMyInfo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateMyInfo,
    onSuccess: (data) => queryClient.setQueryData(MY_INFO_QUERY_KEY, data),
  });
}

export const isDuplicateNicknameError = (error: Error | null) =>
  error instanceof ApiError && error.errorCode === 'DUPLICATE_NICKNAME';
