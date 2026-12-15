import type {
  MyInfoResponse,
  MyMoneyResponse,
  NicknameCheckResponse,
  UpdateMyInfoRequest,
} from '../../src/types/member';
import { clearRefreshCookie, type Route } from '../http';
import { broadcastPlaza } from '../socket/clients';
import { removeFromPlaza } from '../socket/plaza';
import {
  alarmEnabled,
  currentNickname,
  deleteMember,
  equippedItems,
  INITIAL_MONEY,
  isActiveMember,
  isNicknameTaken,
  moneys,
  nicknames,
  participants,
  profiles,
} from '../store';
import { isInt } from '../utils';

// 이 닉네임으로 가입한 회원은 탈퇴 시 409 응답 (진행 중인 경매·거래가 있는 경우 테스트용)
const WITHDRAWAL_BLOCKED_NICKNAME = 'busy';

function getMyInfo(token: string, memberId: number): MyInfoResponse {
  const nickname = currentNickname(token, memberId);
  const { name, age } = profiles.get(memberId) ?? { name: nickname, age: 10 };
  const equippedItem = equippedItems.get(memberId);
  return {
    memberId,
    name,
    nickname,
    age,
    alarm: alarmEnabled.get(memberId) ?? true,
    equippedItemList: equippedItem
      ? [
          {
            itemId: equippedItem.itemId,
            itemCode: equippedItem.itemCode,
            imageUrl: equippedItem.itemImageUrl,
          },
        ]
      : [],
  };
}

export const memberRoutes: Route[] = [
  {
    method: 'GET',
    path: '/api/members/me',
    handle: (ctx) => {
      const me = ctx.authMember();
      if (!me) return;
      ctx.ok(getMyInfo(me.token, me.memberId), '내 정보 조회 요청이 성공했습니다.');
    },
  },
  {
    method: 'PATCH',
    path: '/api/members/me',
    handle: (ctx) => {
      const me = ctx.authMember();
      if (!me) return;
      const { token, memberId } = me;
      ctx.readJson<UpdateMyInfoRequest>(({ nickname, age }) => {
        if (!isActiveMember(token, memberId)) {
          return ctx.fail(404, 'MEMBER_NOT_FOUND', '존재하지 않는 회원입니다.');
        }
        if ((nickname ?? null) === null && (age ?? null) === null) {
          return ctx.badRequest();
        }
        const errors = [
          nickname != null &&
            (typeof nickname !== 'string' || nickname.trim() === '' || nickname.length > 10) &&
            'nickname: 닉네임은 1~10자여야 합니다.',
          age != null && (!isInt(age) || age < 1) && 'age: 나이는 1 이상이어야 합니다.',
        ].filter(Boolean);
        if (errors.length > 0) return ctx.badRequest(errors.join(', '));
        if (typeof nickname === 'string' && isNicknameTaken(nickname, memberId)) {
          return ctx.fail(409, 'DUPLICATE_NICKNAME', '이미 사용 중인 닉네임입니다.');
        }
        if (typeof nickname === 'string') {
          nicknames.set(memberId, nickname);
          const participant = participants.get(memberId);
          if (participant) {
            participant.nickname = nickname;
            broadcastPlaza({ type: 'user_joined', ...participant, ts: Date.now() });
          }
        }
        if (isInt(age)) {
          const profile = profiles.get(memberId) ?? { name: currentNickname(token, memberId), age };
          profiles.set(memberId, { ...profile, age });
        }
        ctx.ok(getMyInfo(token, memberId), '내 정보 수정 요청이 성공했습니다.');
      });
    },
  },
  {
    method: 'DELETE',
    path: '/api/members/me',
    handle: (ctx) => {
      const me = ctx.authMember();
      if (!me) return;
      if (me.token === WITHDRAWAL_BLOCKED_NICKNAME) {
        return ctx.fail(
          409,
          'WITHDRAWAL_NOT_ALLOWED',
          '진행 중인 경매 또는 거래가 있어 탈퇴할 수 없습니다.',
        );
      }
      removeFromPlaza(me.memberId);
      deleteMember(me.token, me.memberId);
      clearRefreshCookie(ctx.res);
      ctx.ok(null, '회원 탈퇴 요청이 성공했습니다.');
    },
  },
  {
    method: 'GET',
    path: '/api/members/me/money',
    handle: (ctx) => {
      const me = ctx.authMember();
      if (!me) return;
      ctx.ok(
        {
          memberId: me.memberId,
          money: moneys.get(me.memberId) ?? INITIAL_MONEY,
        } satisfies MyMoneyResponse,
        '소유 금액 조회 요청이 성공했습니다.',
      );
    },
  },
  {
    method: 'GET',
    path: '/api/members/nickname-check',
    handle: (ctx) => {
      const nickname = ctx.searchParams.get('nickname') ?? '';
      if (nickname.trim() === '' || nickname.length > 10) {
        return ctx.badRequest();
      }
      ctx.ok(
        { isDuplicated: isNicknameTaken(nickname) } satisfies NicknameCheckResponse,
        '닉네임 중복확인 요청이 성공했습니다.',
      );
    },
  },
];
