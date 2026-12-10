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

export interface NotificationListResponse {
  unreadCount: number;
  notifications: MoaNotification[];
}
