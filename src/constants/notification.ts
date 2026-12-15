import type { NotificationType } from '@/types/notification';

export const NOTIFICATION_LABELS: Record<NotificationType, string> = {
  TRADE: '거래',
  DEPOSIT: '예적금',
  AUCTION: '경매',
};

export const NOTIFICATION_BADGES = {
  TRADE: 'trade',
  DEPOSIT: 'saving',
  AUCTION: 'auction',
} as const satisfies Record<NotificationType, string>;
