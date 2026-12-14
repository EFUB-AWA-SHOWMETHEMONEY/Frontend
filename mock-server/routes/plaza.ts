import type { PlazaSnapshot } from '../../src/types/socket';
import type { Route } from '../http';
import { participants } from '../store';

export const plazaRoutes: Route[] = [
  {
    method: 'GET',
    path: '/api/plaza/participants',
    handle: (ctx) => {
      if (ctx.authenticate() === null) return;
      const list = [...participants.values()];
      ctx.ok(
        {
          snapshotAt: Date.now(),
          participantCount: list.length,
          participants: list,
        } satisfies PlazaSnapshot,
        '광장 참여자 조회 요청이 성공했습니다.',
      );
    },
  },
];
