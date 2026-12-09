export type NotificationType = 'TRADE_REQUEST' | 'SAVING_MATURITY' | 'NOTICE';

export interface MoaNotification {
  id: string;
  type: NotificationType;
  message: string;
  createdAt: string;
  read: boolean;
}
