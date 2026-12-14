import { api } from '@/api/client';
import type {
  DeleteNotificationResponse,
  NotificationListResponse,
  NotificationSettingResponse,
  ReadNotificationResponse,
} from '@/types/notification';

export function fetchNotifications(signal?: AbortSignal): Promise<NotificationListResponse> {
  return api.get<NotificationListResponse>('/api/notifications', { signal });
}

export function updateNotificationSetting(enabled: boolean): Promise<NotificationSettingResponse> {
  return api.put<NotificationSettingResponse>('/api/notifications', { enabled });
}

export function readNotification(notificationId: number): Promise<ReadNotificationResponse> {
  return api.patch<ReadNotificationResponse>(`/api/notifications/${notificationId}/read`);
}

export function deleteNotification(notificationId: number): Promise<DeleteNotificationResponse> {
  return api.patch<DeleteNotificationResponse>(`/api/notifications/${notificationId}/delete`);
}
