import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchNotifications } from '@/api/notification';
import type { NotificationListResponse } from '@/types/notification';

export const NOTIFICATIONS_QUERY_KEY = ['notifications'] as const;

export function useNotifications() {
  return useQuery({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: ({ signal }) => fetchNotifications(signal),
  });
}

// TODO: 읽음 처리·삭제 API 연동 전까지 화면에만 반영하고, 다시 불러오면 서버 값으로 돌아감
export function useLocalNotificationActions() {
  const queryClient = useQueryClient();
  const update = (
    change: (
      list: NotificationListResponse['notifications'],
    ) => NotificationListResponse['notifications'],
  ) =>
    queryClient.setQueryData<NotificationListResponse>(NOTIFICATIONS_QUERY_KEY, (current) => {
      if (!current) return current;
      const notifications = change(current.notifications);
      return { notifications, unreadCount: notifications.filter((n) => !n.isRead).length };
    });

  return {
    markRead: (id: number) =>
      update((list) => list.map((n) => (n.notificationId === id ? { ...n, isRead: true } : n))),
    remove: (id: number) => update((list) => list.filter((n) => n.notificationId !== id)),
  };
}
