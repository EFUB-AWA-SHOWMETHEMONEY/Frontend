import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { updateNotificationSetting } from '@/api/notification';
import { MY_INFO_QUERY_KEY, useMyInfo } from '@/hooks/useMyInfo';
import type { MyInfoResponse } from '@/types/member';

const NOTIFICATION_SETTING_MUTATION_KEY = ['notification-setting'] as const;

export function useNotificationEnabled() {
  return useMyInfo().data?.alarm ?? false;
}

export function useNotificationSetting() {
  const queryClient = useQueryClient();
  const hasMyInfo = useMyInfo().data !== undefined;
  const isPending = useIsMutating({ mutationKey: NOTIFICATION_SETTING_MUTATION_KEY }) > 0;

  const setAlarm = (alarm: boolean) =>
    queryClient.setQueryData<MyInfoResponse>(MY_INFO_QUERY_KEY, (current) =>
      current ? { ...current, alarm } : current,
    );

  const mutation = useMutation({
    mutationKey: NOTIFICATION_SETTING_MUTATION_KEY,
    mutationFn: updateNotificationSetting,
    onMutate: async (enabled) => {
      await queryClient.cancelQueries({ queryKey: MY_INFO_QUERY_KEY, exact: true });
      const previous = queryClient.getQueryData<MyInfoResponse>(MY_INFO_QUERY_KEY)?.alarm;
      setAlarm(enabled);
      return { previous };
    },
    onSuccess: ({ enabled }) => setAlarm(enabled),
    onError: (_error, _enabled, context) => {
      if (context?.previous !== undefined) setAlarm(context.previous);
    },
  });

  return {
    isPending: isPending || !hasMyInfo,
    isError: mutation.isError,
    toggle: (enabled: boolean) => {
      if (!hasMyInfo || isPending) return;
      mutation.mutate(enabled);
    },
  };
}
