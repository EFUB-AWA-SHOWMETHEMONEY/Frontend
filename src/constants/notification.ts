import type { MoaNotification, NotificationType } from '@/types/notification';

export const NOTIFICATION_LABELS: Record<NotificationType, string> = {
  TRADE_REQUEST: '거래 요청',
  SAVING_MATURITY: '예적금 만기',
  NOTICE: '공지',
};

export const NOTIFICATION_BADGES = {
  TRADE_REQUEST: 'trade',
  SAVING_MATURITY: 'saving',
  NOTICE: 'notice',
} as const satisfies Record<NotificationType, string>;

const DAY = 24 * 60 * 60 * 1000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

// TODO: 알림 API 연동 전까지 쓰는 목 데이터
export const createMockNotifications = (): MoaNotification[] => [
  {
    id: 'mock-1',
    type: 'TRADE_REQUEST',
    message: '멍멍이님의 거래 요청이 들어왔습니다',
    createdAt: ago(0),
    read: false,
  },
  {
    id: 'mock-2',
    type: 'SAVING_MATURITY',
    message: '꼬박꼬박 적금이 만기되었습니다',
    createdAt: ago(2 * DAY),
    read: false,
  },
  {
    id: 'mock-3',
    type: 'TRADE_REQUEST',
    message: '찍찍님의 거래 요청이 들어왔습니다',
    createdAt: ago(5 * DAY),
    read: false,
  },
  {
    id: 'mock-4',
    type: 'NOTICE',
    message: '11/04 22:00~23:50 서버 점검 예정',
    createdAt: ago(5 * DAY),
    read: false,
  },
];
