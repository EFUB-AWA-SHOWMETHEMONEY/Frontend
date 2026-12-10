import { api } from '@/api/client';
import type { NotificationListResponse } from '@/types/notification';

export function fetchNotifications(signal?: AbortSignal): Promise<NotificationListResponse> {
  return api.get<NotificationListResponse>('/api/notifications', { signal });
}
