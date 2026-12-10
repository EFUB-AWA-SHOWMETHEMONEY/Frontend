import { useIsMutating, useMutation } from '@tanstack/react-query';
import { useStore } from 'zustand';
import { updateNotificationSetting } from '@/api/notification';
import { useMyInfo } from '@/hooks/useMyInfo';
import { notificationStore } from '@/stores/notificationStore';

const NOTIFICATION_SETTING_MUTATION_KEY = ['notification-setting'] as const;

export function useNotificationEnabled() {
  const memberId = useMyInfo().data?.memberId;
  return useStore(notificationStore, (state) =>
    memberId === undefined ? false : (state.enabledByMember[memberId] ?? true),
  );
}

export function useNotificationSetting() {
  const memberId = useMyInfo().data?.memberId;
  const isPending = useIsMutating({ mutationKey: NOTIFICATION_SETTING_MUTATION_KEY }) > 0;
  const mutation = useMutation({
    mutationKey: NOTIFICATION_SETTING_MUTATION_KEY,
    mutationFn: ({ enabled }: { memberId: number; enabled: boolean }) =>
      updateNotificationSetting(enabled),
    onMutate: ({ memberId, enabled }) => {
      const previous = notificationStore.getState().enabledByMember[memberId] ?? true;
      notificationStore.getState().setEnabled(memberId, enabled);
      return { previous };
    },
    onSuccess: ({ memberId, enabled }) =>
      notificationStore.getState().setEnabled(memberId, enabled),
    onError: (_error, { memberId }, context) => {
      if (context) notificationStore.getState().setEnabled(memberId, context.previous);
    },
  });

  return {
    isPending: isPending || memberId === undefined,
    isError: mutation.isError,
    toggle: (enabled: boolean) => {
      if (memberId === undefined || isPending) return;
      mutation.mutate({ memberId, enabled });
    },
  };
}
