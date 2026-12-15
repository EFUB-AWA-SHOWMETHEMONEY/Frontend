import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { deleteNotification, fetchNotifications, readNotification } from '@/api/notification';
import type { MoaNotification, NotificationListResponse } from '@/types/notification';

export const NOTIFICATIONS_QUERY_KEY = ['notifications'] as const;

export function useNotifications() {
  return useQuery({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: ({ signal }) => fetchNotifications(signal),
  });
}

type NotificationAction = 'read' | 'delete';

const applyAction = (
  list: MoaNotification[],
  id: number,
  action: NotificationAction,
): MoaNotification[] =>
  action === 'read'
    ? list.map((n) => (n.notificationId === id ? { ...n, isRead: true } : n))
    : list.filter((n) => n.notificationId !== id);

export function useNotificationActions() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({
      id,
      action,
    }: {
      id: number;
      action: NotificationAction;
    }): Promise<{ unreadCount: number }> =>
      action === 'read' ? readNotification(id) : deleteNotification(id),
    onMutate: async ({ id, action }) => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
      queryClient.setQueryData<NotificationListResponse>(NOTIFICATIONS_QUERY_KEY, (current) => {
        if (!current) return current;
        const notifications = applyAction(current.notifications, id, action);
        return { notifications, unreadCount: notifications.filter((n) => !n.isRead).length };
      });
    },
    onSuccess: (result) =>
      queryClient.setQueryData<NotificationListResponse>(NOTIFICATIONS_QUERY_KEY, (current) =>
        current ? { ...current, unreadCount: result.unreadCount } : current,
      ),
    onError: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
  });

  return {
    markRead: (id: number) => mutation.mutate({ id, action: 'read' }),
    remove: (id: number) => mutation.mutate({ id, action: 'delete' }),
  };
}
