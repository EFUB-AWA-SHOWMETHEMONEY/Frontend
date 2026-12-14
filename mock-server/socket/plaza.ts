import {
  PLAZA_HEIGHT,
  PLAZA_WIDTH,
  STOMP_DEST,
  type ChatPayload,
  type MovePayload,
  type PlazaParticipant,
} from '../../src/types/socket';
import { currentNickname, equippedItems, isActiveMember, moveSeqs, participants } from '../store';
import { clamp, isInt, parseJsonObject } from '../utils';
import { broadcastPlaza, clients, sendError, type Client } from './clients';

export const MOVE_INTERVAL_MS = 100;
const CHAT_MAX_LENGTH = 100;

// memberId별로 가장 나중에 광장을 구독한 연결만 유효
const plazaSessions = new Map<number, Client>();

export function handleMove(client: Client, body: string) {
  const now = Date.now();
  if (now - client.lastMoveAt < MOVE_INTERVAL_MS) return;
  const payload = parseJsonObject(body);
  if (!payload) {
    sendError(client, 'BAD_REQUEST', '요청 본문은 JSON 객체여야 해요.');
    return;
  }
  const { x, y, seq } = payload as Partial<MovePayload>;
  if (!isInt(x) || !isInt(y) || !isInt(seq)) {
    sendError(client, 'BAD_REQUEST', 'x, y, seq는 정수로 보내야 해요.');
    return;
  }
  if (!client.inPlaza) {
    sendError(client, 'NOT_IN_ROOM', '광장에 존재하지 않는 회원입니다.');
    return;
  }

  if (plazaSessions.get(client.memberId) !== client) return;
  if (seq <= (moveSeqs.get(client.memberId) ?? 0)) return;

  const me = participants.get(client.memberId);
  if (!me) return;

  client.lastMoveAt = now;
  moveSeqs.set(client.memberId, seq);
  me.x = clamp(x, 0, PLAZA_WIDTH - 1);
  me.y = clamp(y, 0, PLAZA_HEIGHT - 1);
  broadcastPlaza({
    type: 'position_update',
    memberId: client.memberId,
    x: me.x,
    y: me.y,
    seq,
    ts: now,
  });
}

export function handleChat(client: Client, body: string) {
  const now = Date.now();
  const payload = parseJsonObject(body);
  if (!payload) {
    sendError(client, 'BAD_REQUEST', '요청 본문은 JSON 객체여야 해요.');
    return;
  }
  const { text } = payload as Partial<ChatPayload>;

  // 누락,공백,100자 초과 → BAD_REQUEST
  if (typeof text !== 'string' || text.trim() === '') {
    sendError(client, 'BAD_REQUEST', '채팅 내용을 입력해주세요.');
    return;
  }
  // 글자 수는 공백 제거 전 원문 기준
  if (text.length > CHAT_MAX_LENGTH) {
    sendError(client, 'BAD_REQUEST', `채팅은 ${CHAT_MAX_LENGTH}자까지 가능해요.`);
    return;
  }
  if (!client.inPlaza) {
    sendError(client, 'NOT_IN_ROOM', '광장에 존재하지 않는 회원입니다.');
    return;
  }
  const trimmed = text.trim(); // 공백 제거 후 브로드캐스트
  broadcastPlaza({
    type: 'chat_message',
    memberId: client.memberId,
    nickname: currentNickname(client.nickname, client.memberId),
    text: trimmed.replace(/바보/g, (word) => '*'.repeat(word.length)), // 금지어 마스킹 흉내
    ts: now,
  });
}

// 구독 시작 시 광장 입장 처리
function joinPlaza(client: Client) {
  if (client.inPlaza) return;
  if (!isActiveMember(client.nickname, client.memberId)) return; // 탈퇴한 회원은 재입장 불가
  client.inPlaza = true;
  const replaced = plazaSessions.has(client.memberId);
  plazaSessions.set(client.memberId, client);
  moveSeqs.delete(client.memberId);
  if (replaced) return; // 다른 탭에서 이미 입장해 있으면 세션만 교체하고 위치 유지, 입장 알림 생략

  const me: PlazaParticipant = {
    memberId: client.memberId,
    nickname: currentNickname(client.nickname, client.memberId),
    equippedItem: equippedItems.get(client.memberId) ?? null,
    x: PLAZA_WIDTH / 2,
    y: PLAZA_HEIGHT / 2,
  };
  participants.set(me.memberId, me);
  broadcastPlaza({ type: 'user_joined', ...me, ts: Date.now() });
}

export function leavePlaza(client: Client) {
  if (!client.inPlaza) return;
  client.inPlaza = false;
  if (plazaSessions.get(client.memberId) !== client) return;

  plazaSessions.delete(client.memberId);
  participants.delete(client.memberId);
  moveSeqs.delete(client.memberId);
  broadcastPlaza({ type: 'user_left', memberId: client.memberId, ts: Date.now() });
}

// 탈퇴 시: 연결은 남아 있어도 광장에서는 즉시 퇴장 (교체된 탭 포함)
export function removeFromPlaza(memberId: number) {
  const session = plazaSessions.get(memberId);
  if (session) leavePlaza(session);
  for (const client of clients) {
    if (client.memberId === memberId) client.inPlaza = false;
  }
}

// 구독 목록이 바뀔 때마다 호출: 광장 구독이 하나라도 있으면 입장, 하나도 없으면 퇴장
export function syncPlazaPresence(client: Client) {
  const hasPlazaSub = [...client.subscriptions.values()].includes(STOMP_DEST.PLAZA_TOPIC);
  if (hasPlazaSub) joinPlaza(client);
  else leavePlaza(client);
}
