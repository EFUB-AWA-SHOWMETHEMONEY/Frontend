import type { AttendanceResponse } from '../../src/types/attendance';
import type { Route } from '../http';
import { attendedOn, INITIAL_MONEY, moneys } from '../store';
import { toKstDateTime } from '../utils';

const ATTENDANCE_REWARD = 500;

export const attendanceRoutes: Route[] = [
  {
    method: 'POST',
    path: '/api/attendance',
    handle: (ctx) => {
      const me = ctx.authMember();
      if (!me) return;
      const { memberId } = me;
      const today = toKstDateTime(Date.now()).slice(0, 10);
      if (attendedOn.get(memberId) === today) {
        return ctx.fail(409, 'ALREADY_RECEIVED_REWARD', '이미 오늘의 보상을 받았습니다.');
      }
      attendedOn.set(memberId, today);
      const balance = (moneys.get(memberId) ?? INITIAL_MONEY) + ATTENDANCE_REWARD;
      moneys.set(memberId, balance);
      ctx.ok({ memberId, balance } satisfies AttendanceResponse, '출석 보상 지급 성공.');
    },
  },
];
