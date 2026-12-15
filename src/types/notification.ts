export type NotificationType = 'TRADE' | 'DEPOSIT' | 'AUCTION';

export interface MoaNotification {
  notificationId: number;
  type: NotificationType;
  content: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationSettingResponse {
  memberId: number;
  enabled: boolean;
}

export interface ReadNotificationResponse {
  notificationId: number;
  isRead: true;
  unreadCount: number;
}

export interface DeleteNotificationResponse {
  notificationId: number;
  expired: true;
  unreadCount: number;
}

export interface NotificationListResponse {
  unreadCount: number;
  notifications: MoaNotification[];
}
