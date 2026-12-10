import { useMutation } from '@tanstack/react-query';
import { updateNotificationSetting } from '@/api/notification';
import { notificationStore } from '@/stores/notificationStore';

export function useNotificationSetting() {
  return useMutation({
    mutationFn: updateNotificationSetting,
    onMutate: (enabled) => {
      const previous = notificationStore.getState().enabled;
      notificationStore.getState().setEnabled(enabled);
      return { previous };
    },
    onSuccess: ({ enabled }) => notificationStore.getState().setEnabled(enabled),
    onError: (_error, _enabled, context) => {
      if (context) notificationStore.getState().setEnabled(context.previous);
    },
  });
}
