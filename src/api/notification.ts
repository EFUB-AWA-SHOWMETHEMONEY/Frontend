import { api } from '@/api/client';
import type { NotificationListResponse, NotificationSettingResponse } from '@/types/notification';

export function fetchNotifications(signal?: AbortSignal): Promise<NotificationListResponse> {
  return api.get<NotificationListResponse>('/api/notifications', { signal });
}

export function updateNotificationSetting(enabled: boolean): Promise<NotificationSettingResponse> {
  return api.put<NotificationSettingResponse>('/api/notifications', { enabled });
}
