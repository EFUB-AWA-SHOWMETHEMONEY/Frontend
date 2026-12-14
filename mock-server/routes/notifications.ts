import type {
  DeleteNotificationResponse,
  MoaNotification,
  NotificationListResponse,
  NotificationSettingResponse,
  ReadNotificationResponse,
} from '../../src/types/notification';
import type { Ctx, Route } from '../http';
import { alarmEnabled, isActiveMember, notifications } from '../store';
import { isInt, toKstDateTime } from '../utils';

const NOTIFICATION_EXPIRE_DAYS = 30;
const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

let nextNotificationId = 1;

function getNotifications(memberId: number) {
  let list = notifications.get(memberId);
  if (!list) {
    const now = Date.now();
    const samples: [MoaNotification['type'], string, number, boolean, boolean][] = [
      ['AUCTION', '밀짚모자 경매에서 낙찰되었습니다!', 5 * MINUTE_MS, false, false],
      [
        'TRADE',
        '짤랑님이 거래를 확정했습니다. 확정하면 거래가 완료됩니다.',
        40 * MINUTE_MS,
        false,
        false,
      ],
      [
        'AUCTION',
        '선글라스 경매에 더 높은 입찰이 들어와 입찰금 3,000원이 반환되었습니다.',
        3 * 60 * MINUTE_MS,
        false,
        false,
      ],
      ['AUCTION', '왕관이(가) 15,000원에 낙찰되었습니다.', 20 * 60 * MINUTE_MS, true, false],
      ['DEPOSIT', '튼튼 정기 예금이 만기되어 25,000원이 입금되었습니다.', 2 * DAY_MS, true, false],
      ['TRADE', '찍찍님이 거래를 제안했습니다.', 5 * DAY_MS, true, false],
      ['TRADE', '멍멍이님과의 거래가 만료되었습니다.', DAY_MS, false, true],
      ['AUCTION', '리본 경매가 유찰되어 아이템이 반환되었습니다.', 31 * DAY_MS, false, false],
    ];
    list = samples.map(([type, content, ago, isRead, expired]) => ({
      notificationId: nextNotificationId++,
      type,
      content,
      isRead,
      expired,
      createdAt: toKstDateTime(now - ago),
    }));
    notifications.set(memberId, list);
  }
  const expireBefore = toKstDateTime(Date.now() - NOTIFICATION_EXPIRE_DAYS * DAY_MS);
  return list
    .filter((n) => !n.expired && n.createdAt >= expireBefore)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.notificationId - a.notificationId);
}

const countUnread = (memberId: number) =>
  getNotifications(memberId).filter((n) => !n.isRead).length;

// 읽음은 목록에 보이는 알림만, 삭제는 만료 여부와 상관없이 행이 있으면 처리
function findNotification(ctx: Ctx, onlyVisible: boolean) {
  const me = ctx.authMember();
  if (!me) return null;
  const id = Number(ctx.params.notificationId);
  if (!isInt(id) || id < 1) {
    ctx.badRequest();
    return null;
  }
  const visible = getNotifications(me.memberId);
  const candidates = onlyVisible ? visible : (notifications.get(me.memberId) ?? []);
  const notification = candidates.find((n) => n.notificationId === id);
  if (!notification) {
    ctx.fail(404, 'NOTIFICATION_NOT_FOUND', '존재하지 않는 알림입니다.');
    return null;
  }
  return { notification, memberId: me.memberId };
}

export const notificationRoutes: Route[] = [
  {
    method: 'PATCH',
    path: '/api/notifications/:notificationId/read',
    handle: (ctx) => {
      const found = findNotification(ctx, true);
      if (!found) return;
      found.notification.isRead = true;
      ctx.ok(
        {
          notificationId: found.notification.notificationId,
          isRead: true,
          unreadCount: countUnread(found.memberId),
        } satisfies ReadNotificationResponse,
        '알림 읽음 처리에 성공했습니다.',
      );
    },
  },
  {
    method: 'PATCH',
    path: '/api/notifications/:notificationId/delete',
    handle: (ctx) => {
      const found = findNotification(ctx, false);
      if (!found) return;
      found.notification.expired = true;
      ctx.ok(
        {
          notificationId: found.notification.notificationId,
          expired: true,
          unreadCount: countUnread(found.memberId),
        } satisfies DeleteNotificationResponse,
        '알림 삭제 처리에 성공했습니다.',
      );
    },
  },
  {
    method: 'GET',
    path: '/api/notifications',
    handle: (ctx) => {
      const me = ctx.authMember();
      if (!me) return;
      const read = ctx.searchParams.get('read');
      if (read !== null && read !== 'true' && read !== 'false') {
        return ctx.badRequest();
      }
      const active = getNotifications(me.memberId);
      ctx.ok(
        {
          unreadCount: active.filter((n) => !n.isRead).length,
          notifications: active
            .filter((n) => read === null || n.isRead === (read === 'true'))
            .map(({ notificationId, type, content, isRead, createdAt }) => ({
              notificationId,
              type,
              content,
              isRead,
              createdAt,
            })),
        } satisfies NotificationListResponse,
        '내 알림 목록 조회 요청이 성공했습니다.',
      );
    },
  },
  {
    method: 'PUT',
    path: '/api/notifications',
    handle: (ctx) => {
      const me = ctx.authMember();
      if (!me) return;
      ctx.readJson<{ enabled: boolean }>(({ enabled }) => {
        if (!isActiveMember(me.token, me.memberId)) {
          return ctx.fail(404, 'MEMBER_NOT_FOUND', '존재하지 않는 회원입니다.');
        }
        if (typeof enabled !== 'boolean') {
          return ctx.badRequest('enabled 값이 필요합니다.');
        }
        alarmEnabled.set(me.memberId, enabled);
        ctx.ok(
          { memberId: me.memberId, enabled } satisfies NotificationSettingResponse,
          '알림 설정 변경에 성공했습니다.',
        );
      });
    },
  },
];
