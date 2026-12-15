import type { InventoryItem } from '../src/types/inventory';
import type { MoaNotification } from '../src/types/notification';
import type { EquippedItem, PlazaParticipant } from '../src/types/socket';

export const INITIAL_MONEY = 1000;
// 이 값을 액세스 토큰으로 보내면 만료 응답 (자동 재발급 테스트용)
export const EXPIRED_ACCESS_TOKEN = 'expired';
export const BOT_NICKNAMES = ['모아', '아모', '모모'];

export const memberIds = new Map<string, number>();
let nextMemberId = 1001; // 봇 1-3, 유저 1001-
export const createMemberId = () => nextMemberId++;

export const accounts = new Map<string, { password: string; memberId: number; nickname: string }>();
// 목업: 인가코드 하나를 카카오 계정 하나로 취급
export const socialMembers = new Map<string, { memberId: number; nickname: string }>();
export const profiles = new Map<number, { name: string; age: number }>();
// 목업: 액세스 토큰은 가입할 때의 닉네임으로 유지하고, 수정한 닉네임은 따로 보관
export const nicknames = new Map<number, string>();
export const moneys = new Map<number, number>();
export const attendedOn = new Map<number, string>();
export const notifications = new Map<number, (MoaNotification & { expired: boolean })[]>();
export const alarmEnabled = new Map<number, boolean>();
// 착용 여부는 equippedItems에서 계산
export const inventories = new Map<number, Omit<InventoryItem, 'isEquipped'>[]>();
// 목업: 한 번에 하나만 착용
export const equippedItems = new Map<number, EquippedItem>();
// 회원당 Refresh Token 하나만 유지 (재발급·재로그인 시 덮어씀)
export const refreshTokens = new Map<number, { token: string; nickname: string }>();

// 광장에 있는 유저
export const participants = new Map<number, PlazaParticipant>();
export const moveSeqs = new Map<number, number>();
export function nextSeq(memberId: number) {
  const seq = (moveSeqs.get(memberId) ?? 0) + 1;
  moveSeqs.set(memberId, seq);
  return seq;
}

// 회원별 상태를 추가하면 여기서도 지울 것
export function deleteMember(token: string, memberId: number) {
  memberIds.delete(token);
  profiles.delete(memberId);
  nicknames.delete(memberId);
  moneys.delete(memberId);
  attendedOn.delete(memberId);
  notifications.delete(memberId);
  alarmEnabled.delete(memberId);
  inventories.delete(memberId);
  equippedItems.delete(memberId);
  refreshTokens.delete(memberId);
  for (const [loginId, account] of accounts) {
    if (account.memberId === memberId) accounts.delete(loginId);
  }
  for (const [socialId, member] of socialMembers) {
    if (member.memberId === memberId) socialMembers.delete(socialId);
  }
}

// 본문을 기다리는 사이 탈퇴·재가입했는지 확인
export function isActiveMember(token: string, memberId: number) {
  return memberIds.get(token) === memberId;
}

export function currentNickname(token: string, memberId: number) {
  return nicknames.get(memberId) ?? token;
}

// 대소문자만 다른 닉네임도 중복, 만료 테스트용 토큰 값은 닉네임으로 사용 불가
export function isNicknameTaken(nickname: string, exceptMemberId?: number) {
  const target = nickname.toLowerCase();
  return (
    target === EXPIRED_ACCESS_TOKEN ||
    [...memberIds].some(
      ([token, memberId]) =>
        memberId !== exceptMemberId &&
        (token.toLowerCase() === target ||
          currentNickname(token, memberId).toLowerCase() === target),
    ) ||
    BOT_NICKNAMES.some((bot) => bot.toLowerCase() === target)
  );
}

// 개발 테스트 회원: 목업 서버가 켜질 때마다 준비 (프론트 Mock 모드 자동 로그인 계정과 동일)
export const TEST_MEMBER = {
  loginId: 'test',
  password: 'test1234',
  nickname: '모아테스터',
  name: '김모아',
  age: 12,
};
{
  const memberId = createMemberId();
  memberIds.set(TEST_MEMBER.nickname, memberId);
  profiles.set(memberId, { name: TEST_MEMBER.name, age: TEST_MEMBER.age });
  accounts.set(TEST_MEMBER.loginId, {
    password: TEST_MEMBER.password,
    memberId,
    nickname: TEST_MEMBER.nickname,
  });
}
