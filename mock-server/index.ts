import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import type { ApiResponse } from '../src/types/api';
import type {
  AuthTokenResponse,
  LoginRequest,
  ReissueResponse,
  SignupRequest,
  SocialLoginRequest,
  SocialSignupRequest,
} from '../src/types/auth';
import type { AttendanceResponse } from '../src/types/attendance';
import type {
  MoaNotification,
  NotificationListResponse,
  NotificationSettingResponse,
} from '../src/types/notification';
import type {
  MyInfoResponse,
  MyMoneyResponse,
  NicknameCheckResponse,
  UpdateMyInfoRequest,
} from '../src/types/member';
import {
  PLAZA_HEIGHT,
  PLAZA_WIDTH,
  STOMP_DEST,
  type ChatPayload,
  type MovePayload,
  type PlazaEvent,
  type PlazaParticipant,
  type PlazaSnapshot,
  type SocketError,
} from '../src/types/socket';

const PORT = 4000;
const MOVE_INTERVAL_MS = 100;
const CHAT_MAX_LENGTH = 100;

// STOMP 프레임 읽기/쓰기
interface Frame {
  command: string;
  headers: Record<string, string>;
  body: string;
}

function parseFrames(raw: string): Frame[] {
  return raw
    .split('\0')
    .map((chunk) => chunk.replace(/^(\r?\n)+/, ''))
    .filter((chunk) => chunk.length > 0)
    .map((chunk) => {
      const sep = /\r?\n\r?\n/.exec(chunk);
      const head = sep ? chunk.slice(0, sep.index) : chunk;
      const body = sep ? chunk.slice(sep.index + sep[0].length) : '';
      const [command, ...headerLines] = head.split(/\r?\n/);
      const headers: Record<string, string> = {};
      for (const line of headerLines) {
        const idx = line.indexOf(':');
        if (idx > 0) headers[line.slice(0, idx)] = line.slice(idx + 1);
      }
      return { command: command.trim(), headers, body };
    });
}

function buildFrame(command: string, headers: Record<string, string>, body = ''): string {
  const headerText = Object.entries(headers)
    .map(([k, v]) => `${k}:${v}`)
    .join('\n');
  return `${command}\n${headerText}\n\n${body}\0`;
}

// 접속한 클라이언트 관리

interface Client {
  ws: WebSocket;
  authenticated: boolean; // CONNECT 인증을 통과 여부
  memberId: number;
  nickname: string;
  subscriptions: Map<string, string>;
  inPlaza: boolean;
  lastMoveAt: number;
}

const clients = new Set<Client>();

// 광장에 있는 유저
const participants = new Map<number, PlazaParticipant>();

const moveSeqs = new Map<number, number>();
function nextSeq(memberId: number) {
  const seq = (moveSeqs.get(memberId) ?? 0) + 1;
  moveSeqs.set(memberId, seq);
  return seq;
}

const memberIds = new Map<string, number>();
let nextMemberId = 1001; // 봇 1-3, 유저 1001-
const accounts = new Map<string, { password: string; memberId: number; nickname: string }>();
// 목업: 인가코드 하나를 카카오 계정 하나로 취급
const socialMembers = new Map<string, { memberId: number; nickname: string }>();
const REGISTER_TOKEN_PREFIX = 'register:';
const profiles = new Map<number, { name: string; age: number }>();
// 목업: 액세스 토큰은 가입할 때의 닉네임으로 유지하고, 수정한 닉네임은 따로 보관
const nicknames = new Map<number, string>();
const INITIAL_MONEY = 1000;
const ATTENDANCE_REWARD = 500;
const moneys = new Map<number, number>();
const attendedOn = new Map<number, string>();

const NOTIFICATION_EXPIRE_DAYS = 30;
const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const toKstDateTime = (time: number) =>
  new Date(time + 9 * 60 * MINUTE_MS).toISOString().slice(0, 19);

const notifications = new Map<number, (MoaNotification & { expired: boolean })[]>();
let nextNotificationId = 1;
const alarmEnabled = new Map<number, boolean>();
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
// 회원당 Refresh Token 하나만 유지 (재발급·재로그인 시 덮어씀)
const refreshTokens = new Map<number, { token: string; nickname: string }>();
let refreshSeq = 0;
// 이 값을 액세스 토큰으로 보내면 만료 응답 (자동 재발급 테스트용)
const EXPIRED_ACCESS_TOKEN = 'expired';
// 이 닉네임으로 가입한 회원은 탈퇴 시 409 응답 (진행 중인 경매·거래가 있는 경우 테스트용)
const WITHDRAWAL_BLOCKED_NICKNAME = 'busy';

let messageSeq = 0;

// 특정 클라이언트가 구독한 주소로 메세지 전송
function sendTo(client: Client, destination: string, payload: unknown) {
  for (const [subId, dest] of client.subscriptions) {
    if (dest !== destination) continue;
    client.ws.send(
      buildFrame(
        'MESSAGE',
        {
          destination,
          subscription: subId,
          'message-id': String(messageSeq++),
          'content-type': 'application/json',
        },
        JSON.stringify(payload),
      ),
    );
  }
}

// /topic/plaza 브로드캐스트
function broadcastPlaza(payload: PlazaEvent) {
  for (const client of clients) sendTo(client, STOMP_DEST.PLAZA_TOPIC, payload);
  console.log('[BROADCAST]', payload.type, JSON.stringify(payload));
}

function makeError(errorCode: SocketError['errorCode'], message: string): SocketError {
  return { success: false, errorCode, message, data: null };
}

function sendError(client: Client, errorCode: SocketError['errorCode'], message: string) {
  sendTo(client, STOMP_DEST.ERROR_QUEUE, makeError(errorCode, message));
}

// 메세지 처리 규칙
function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function isInt(value: unknown): value is number {
  return Number.isInteger(value);
}

function parseJsonObject(body: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function handleMove(client: Client, body: string) {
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

function handleChat(client: Client, body: string) {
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

// memberId별로 가장 나중에 광장을 구독한 연결만 유효
const plazaSessions = new Map<number, Client>();

// 구독 시작 시 광장 입장 처리
function joinPlaza(client: Client) {
  if (client.inPlaza) return;
  client.inPlaza = true;
  const replaced = plazaSessions.has(client.memberId);
  plazaSessions.set(client.memberId, client);
  moveSeqs.delete(client.memberId);
  if (replaced) return; // 다른 탭에서 이미 입장해 있으면 세션만 교체하고 위치 유지, 입장 알림 생략

  const me: PlazaParticipant = {
    memberId: client.memberId,
    nickname: currentNickname(client.nickname, client.memberId),
    equippedItem: null,
    x: PLAZA_WIDTH / 2,
    y: PLAZA_HEIGHT / 2,
  };
  participants.set(me.memberId, me);
  broadcastPlaza({ type: 'user_joined', ...me, ts: Date.now() });
}

function leavePlaza(client: Client) {
  if (!client.inPlaza) return;
  client.inPlaza = false;
  if (plazaSessions.get(client.memberId) !== client) return;

  plazaSessions.delete(client.memberId);
  participants.delete(client.memberId);
  moveSeqs.delete(client.memberId);
  broadcastPlaza({ type: 'user_left', memberId: client.memberId, ts: Date.now() });
}

// 구독 목록이 바뀔 때마다 호출: 광장 구독이 하나라도 있으면 입장, 하나도 없으면 퇴장
function syncPlazaPresence(client: Client) {
  const hasPlazaSub = [...client.subscriptions.values()].includes(STOMP_DEST.PLAZA_TOPIC);
  if (hasPlazaSub) joinPlaza(client);
  else leavePlaza(client);
}

// CONNECT 인증 실패: ERROR 프레임을 보내고 연결 종료
function rejectConnect(client: Client, errorCode: SocketError['errorCode'], message: string) {
  const error = makeError(errorCode, message);
  client.ws.send(
    buildFrame(
      'ERROR',
      { message: error.errorCode, 'content-type': 'application/json' },
      JSON.stringify(error),
    ),
  );
  client.ws.close();
}

// STOMP 명령 처리
function handleFrame(client: Client, frame: Frame) {
  const isConnectFrame = frame.command === 'CONNECT' || frame.command === 'STOMP';
  if (!client.authenticated && !isConnectFrame) {
    rejectConnect(client, 'INVALID_STOMP_AUTH_HEADER', 'CONNECT 인증 후에 요청해주세요.');
    return;
  }

  switch (frame.command) {
    case 'CONNECT':
    case 'STOMP': {
      // 현재 목업: "Bearer ~"만 있으면 통과
      const auth = frame.headers['Authorization'] ?? frame.headers['authorization'];
      const token = auth?.replace(/^Bearer\s+/, '').trim();
      if (!auth?.startsWith('Bearer ') || !token) {
        rejectConnect(client, 'INVALID_STOMP_AUTH_HEADER', 'STOMP 인증 헤더가 필요합니다.');
        return;
      }
      try {
        client.nickname = decodeURIComponent(token);
      } catch {
        rejectConnect(client, 'INVALID_AUTH_TOKEN', '유효하지 않은 인증 토큰입니다.');
        return;
      }
      if (!memberIds.has(client.nickname)) memberIds.set(client.nickname, nextMemberId++);
      client.memberId = memberIds.get(client.nickname)!;
      client.authenticated = true;
      client.ws.send(buildFrame('CONNECTED', { version: '1.2', 'heart-beat': '0,0' }));
      console.log(`연결: ${client.nickname}`);
      return;
    }

    case 'SUBSCRIBE': {
      const { id, destination } = frame.headers;
      client.subscriptions.set(id, destination);
      syncPlazaPresence(client);
      return;
    }

    case 'UNSUBSCRIBE': {
      client.subscriptions.delete(frame.headers.id);
      syncPlazaPresence(client);
      return;
    }

    case 'SEND': {
      const dest = frame.headers.destination;
      try {
        if (dest === STOMP_DEST.PLAZA_MOVE) handleMove(client, frame.body);
        else if (dest === STOMP_DEST.PLAZA_CHAT) handleChat(client, frame.body);
      } catch (error) {
        // 여기 오는 건 예상하지 못한 내부 오류
        console.error(`[SEND 처리 오류] ${dest}`, error);
        sendError(client, 'INTERNAL_SERVER_ERROR', '요청 처리 중 오류가 발생했어요.');
      }
      return;
    }

    case 'DISCONNECT': {
      if (frame.headers.receipt) {
        client.ws.send(buildFrame('RECEIPT', { 'receipt-id': frame.headers.receipt }));
      }
      return;
    }
  }
}

// 가짜 유저
interface Bot extends PlazaParticipant {
  targetX: number;
  targetY: number;
}

const randomPos = () => ({
  x: Math.round(40 + Math.random() * (PLAZA_WIDTH - 80)),
  y: Math.round(40 + Math.random() * (PLAZA_HEIGHT - 80)),
});

const BOT_ITEMS = [
  { itemId: 1, itemImageUrl: '/assets/items/1x/hat-straw.png' },
  { itemId: 3, itemImageUrl: '/assets/items/1x/glasses-round.png' },
  { itemId: 5, itemImageUrl: '/assets/items/1x/ribbon-bow.png' },
];

const bots: Bot[] = ['모아', '아모', '모모'].map((nickname, i) => {
  const pos = randomPos();
  const target = randomPos();
  return {
    memberId: i + 1,
    nickname,
    equippedItem: BOT_ITEMS[i % BOT_ITEMS.length],
    ...pos,
    targetX: target.x,
    targetY: target.y,
  };
});

for (const bot of bots) {
  const { targetX, targetY, ...participant } = bot;
  participants.set(bot.memberId, participant);
}

setInterval(() => {
  for (const bot of bots) {
    const dx = bot.targetX - bot.x;
    const dy = bot.targetY - bot.y;
    if (dx === 0 && dy === 0) {
      const next = randomPos();
      bot.targetX = next.x;
      bot.targetY = next.y;
      continue;
    }
    bot.x += Math.sign(dx);
    bot.y += Math.sign(dy);
    const p = participants.get(bot.memberId)!;
    p.x = bot.x;
    p.y = bot.y;
    const event: PlazaEvent = {
      type: 'position_update',
      memberId: bot.memberId,
      x: bot.x,
      y: bot.y,
      seq: nextSeq(bot.memberId),
      ts: Date.now(),
    };
    for (const client of clients) sendTo(client, STOMP_DEST.PLAZA_TOPIC, event);
  }
}, MOVE_INTERVAL_MS);

const BOT_LINES = [
  '안녕하세요!',
  '오늘 퀴즈 풀었어요?',
  '경매 언제 시작해요?',
  '개발 파이팅',
  '쇼미더머니 파이팅',
];

// 8초마다 랜덤 봇이 채팅
setInterval(() => {
  const bot = bots[Math.floor(Math.random() * bots.length)];
  broadcastPlaza({
    type: 'chat_message',
    memberId: bot.memberId,
    nickname: bot.nickname,
    text: BOT_LINES[Math.floor(Math.random() * BOT_LINES.length)],
    ts: Date.now(),
  });
}, 8000);

function currentNickname(token: string, memberId: number) {
  return nicknames.get(memberId) ?? token;
}

// 대소문자만 다른 닉네임도 중복, 만료 테스트용 토큰 값은 닉네임으로 사용 불가
function isNicknameTaken(nickname: string, exceptMemberId?: number) {
  const target = nickname.toLowerCase();
  return (
    target === EXPIRED_ACCESS_TOKEN ||
    [...memberIds].some(
      ([token, memberId]) =>
        memberId !== exceptMemberId &&
        (token.toLowerCase() === target ||
          currentNickname(token, memberId).toLowerCase() === target),
    ) ||
    bots.some((bot) => bot.nickname.toLowerCase() === target)
  );
}

// 서버 실행
const server = http.createServer((req, res) => {
  // withCredentials 요청은 * 대신 요청 origin을 그대로 허용해야 함
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin ?? '*');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Vary', 'Origin');
  if (req.method === 'OPTIONS') return res.writeHead(204).end();

  const sendJson = (status: number, body: ApiResponse<unknown>) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  };

  // 목업: Bearer ~ 만 있으면 통과. 통과하면 토큰(=닉네임), 실패하면 401 응답 후 null
  const authenticate = (): string | null => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) {
      sendJson(401, {
        success: false,
        errorCode: 'ACCESS_TOKEN_REQUIRED',
        data: null,
        message: 'Access Token이 필요합니다.',
      });
      return null;
    }
    let token: string;
    try {
      token = decodeURIComponent(auth.slice('Bearer '.length));
    } catch {
      sendJson(401, {
        success: false,
        errorCode: 'INVALID_ACCESS_TOKEN',
        data: null,
        message: '유효하지 않은 Access Token입니다.',
      });
      return null;
    }
    if (token === EXPIRED_ACCESS_TOKEN) {
      sendJson(401, {
        success: false,
        errorCode: 'EXPIRED_ACCESS_TOKEN',
        data: null,
        message: '만료된 Access Token입니다.',
      });
      return null;
    }
    return token;
  };

  if (req.method === 'POST' && req.url === '/api/auth/logout') {
    const token = authenticate();
    if (token === null) return;
    const memberId = memberIds.get(token);
    if (memberId !== undefined) refreshTokens.delete(memberId);
    res.setHeader(
      'Set-Cookie',
      'refreshToken=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    );
    return sendJson(200, { success: true, data: null, message: '로그아웃 요청이 성공했습니다.' });
  }

  if (req.method === 'DELETE' && req.url === '/api/members/me') {
    const token = authenticate();
    if (token === null) return;
    const memberId = memberIds.get(token);
    if (memberId === undefined) {
      return sendJson(404, {
        success: false,
        errorCode: 'MEMBER_NOT_FOUND',
        data: null,
        message: '존재하지 않는 회원입니다.',
      });
    }
    if (token === WITHDRAWAL_BLOCKED_NICKNAME) {
      return sendJson(409, {
        success: false,
        errorCode: 'WITHDRAWAL_NOT_ALLOWED',
        data: null,
        message: '진행 중인 경매 또는 거래가 있어 탈퇴할 수 없습니다.',
      });
    }
    memberIds.delete(token);
    profiles.delete(memberId);
    nicknames.delete(memberId);
    moneys.delete(memberId);
    attendedOn.delete(memberId);
    notifications.delete(memberId);
    alarmEnabled.delete(memberId);
    refreshTokens.delete(memberId);
    for (const [loginId, account] of accounts) {
      if (account.memberId === memberId) accounts.delete(loginId);
    }
    for (const [socialId, member] of socialMembers) {
      if (member.memberId === memberId) socialMembers.delete(socialId);
    }
    res.setHeader(
      'Set-Cookie',
      'refreshToken=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    );
    return sendJson(200, { success: true, data: null, message: '회원 탈퇴 요청이 성공했습니다.' });
  }

  if (req.method === 'GET' && req.url === '/api/plaza/participants') {
    if (authenticate() === null) return;
    const list = [...participants.values()];
    const snapshot: PlazaSnapshot = {
      snapshotAt: Date.now(),
      participantCount: list.length,
      participants: list,
    };
    return sendJson(200, {
      success: true,
      data: snapshot,
      message: '광장 참여자 조회 요청이 성공했습니다.',
    });
  }

  const findMember = (token: string): number | null => {
    const memberId = memberIds.get(token);
    if (memberId !== undefined) return memberId;
    sendJson(404, {
      success: false,
      errorCode: 'MEMBER_NOT_FOUND',
      data: null,
      message: '존재하지 않는 회원입니다.',
    });
    return null;
  };

  const getMyInfo = (token: string, memberId: number): MyInfoResponse => {
    const nickname = currentNickname(token, memberId);
    const { name, age } = profiles.get(memberId) ?? { name: nickname, age: 10 };
    const equippedItem = participants.get(memberId)?.equippedItem;
    return {
      memberId,
      name,
      nickname,
      age,
      equippedItemList: equippedItem
        ? [{ itemId: equippedItem.itemId, imageUrl: equippedItem.itemImageUrl }]
        : [],
    };
  };

  if (req.method === 'POST' && req.url === '/api/attendance') {
    const token = authenticate();
    if (token === null) return;
    const memberId = findMember(token);
    if (memberId === null) return;
    const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
    if (attendedOn.get(memberId) === today) {
      return sendJson(409, {
        success: false,
        errorCode: 'ALREADY_ATTENDED',
        data: null,
        message: '이미 오늘의 보상을 받았습니다.',
      });
    }
    attendedOn.set(memberId, today);
    const balance = (moneys.get(memberId) ?? INITIAL_MONEY) + ATTENDANCE_REWARD;
    moneys.set(memberId, balance);
    return sendJson(200, {
      success: true,
      data: { memberId, balance } satisfies AttendanceResponse,
      message: '출석 보상 지급 성공.',
    });
  }

  if (req.method === 'GET' && req.url === '/api/members/me') {
    const token = authenticate();
    if (token === null) return;
    const memberId = findMember(token);
    if (memberId === null) return;
    return sendJson(200, {
      success: true,
      data: getMyInfo(token, memberId),
      message: '내 정보 조회 요청이 성공했습니다.',
    });
  }

  if (req.method === 'GET' && req.url === '/api/members/me/money') {
    const token = authenticate();
    if (token === null) return;
    const memberId = memberIds.get(token);
    if (memberId === undefined) {
      return sendJson(404, {
        success: false,
        errorCode: 'MEMBER_NOT_FOUND',
        data: null,
        message: '존재하지 않는 회원입니다.',
      });
    }
    return sendJson(200, {
      success: true,
      data: { memberId, money: moneys.get(memberId) ?? INITIAL_MONEY } satisfies MyMoneyResponse,
      message: '소유 금액 조회 요청이 성공했습니다.',
    });
  }

  const { pathname, searchParams } = new URL(req.url ?? '/', 'http://localhost');
  if (req.method === 'GET' && pathname === '/api/notifications') {
    const token = authenticate();
    if (token === null) return;
    const memberId = findMember(token);
    if (memberId === null) return;
    const read = searchParams.get('read');
    if (read !== null && read !== 'true' && read !== 'false') {
      return sendJson(400, {
        success: false,
        errorCode: 'BAD_REQUEST',
        data: null,
        message: '잘못된 요청입니다.',
      });
    }
    const active = getNotifications(memberId);
    return sendJson(200, {
      success: true,
      data: {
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
      message: '내 알림 목록 조회 요청이 성공했습니다.',
    });
  }

  if (req.method === 'GET' && pathname === '/api/members/nickname-check') {
    const nickname = searchParams.get('nickname') ?? '';
    if (nickname.trim() === '' || nickname.length > 10) {
      return sendJson(400, {
        success: false,
        errorCode: 'BAD_REQUEST',
        data: null,
        message: '잘못된 요청입니다.',
      });
    }
    return sendJson(200, {
      success: true,
      data: { isDuplicated: isNicknameTaken(nickname) } satisfies NicknameCheckResponse,
      message: '닉네임 중복확인 요청이 성공했습니다.',
    });
  }

  const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

  const saveProfile = (memberId: number, name: unknown, age: unknown) => {
    if (isText(name) && isInt(age)) profiles.set(memberId, { name, age });
  };

  const readJson = <T>(handle: (body: { [K in keyof T]?: unknown }) => void) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      let body: unknown;
      try {
        body = JSON.parse(raw);
      } catch {
        body = null;
      }
      if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        return sendJson(400, {
          success: false,
          errorCode: 'BAD_REQUEST',
          data: null,
          message: '잘못된 요청입니다.',
        });
      }
      handle(body);
    });
  };

  if (req.method === 'PATCH' && req.url === '/api/members/me') {
    const token = authenticate();
    if (token === null) return;
    const memberId = findMember(token);
    if (memberId === null) return;
    return readJson<UpdateMyInfoRequest>(({ nickname, age }) => {
      if ((nickname ?? null) === null && (age ?? null) === null) {
        return sendJson(400, {
          success: false,
          errorCode: 'BAD_REQUEST',
          data: null,
          message: '잘못된 요청입니다.',
        });
      }
      const errors = [
        nickname != null &&
          (typeof nickname !== 'string' || nickname.trim() === '' || nickname.length > 10) &&
          'nickname: 닉네임은 1~10자여야 합니다.',
        age != null && (!isInt(age) || age < 1) && 'age: 나이는 1 이상이어야 합니다.',
      ].filter(Boolean);
      if (errors.length > 0) {
        return sendJson(400, {
          success: false,
          errorCode: 'BAD_REQUEST',
          data: null,
          message: errors.join(', '),
        });
      }
      if (typeof nickname === 'string' && isNicknameTaken(nickname, memberId)) {
        return sendJson(409, {
          success: false,
          errorCode: 'DUPLICATE_NICKNAME',
          data: null,
          message: '이미 사용 중인 닉네임입니다.',
        });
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
      sendJson(200, {
        success: true,
        data: getMyInfo(token, memberId),
        message: '내 정보 수정 요청이 성공했습니다.',
      });
    });
  }

  if (req.method === 'PUT' && req.url === '/api/notifications') {
    const token = authenticate();
    if (token === null) return;
    const memberId = findMember(token);
    if (memberId === null) return;
    return readJson<{ enabled: boolean }>(({ enabled }) => {
      if (typeof enabled !== 'boolean') {
        return sendJson(400, {
          success: false,
          errorCode: 'BAD_REQUEST',
          data: null,
          message: 'enabled 값이 필요합니다.',
        });
      }
      alarmEnabled.set(memberId, enabled);
      sendJson(200, {
        success: true,
        data: { memberId, enabled } satisfies NotificationSettingResponse,
        message: '알림 설정 변경에 성공했습니다.',
      });
    });
  }

  const sendAuthToken = (
    status: number,
    memberId: number,
    nickname: string,
    message: string,
    extra: Record<string, unknown> = {},
  ) => {
    sendJson(status, {
      success: true,
      data: {
        ...extra,
        memberId,
        nickname,
        ...issueTokens(memberId, nickname),
      } satisfies AuthTokenResponse,
      message,
    });
  };

  // 목업: 액세스 토큰 = 닉네임 (STOMP CONNECT에서 닉네임으로 사용)
  const issueTokens = (memberId: number, nickname: string): ReissueResponse => {
    const refreshToken = `refresh-${memberId}-${++refreshSeq}`;
    refreshTokens.set(memberId, { token: refreshToken, nickname });
    res.setHeader(
      'Set-Cookie',
      `refreshToken=${refreshToken}; Path=/; HttpOnly; SameSite=Strict; Max-Age=1209600`,
    );
    const expiresIn = 3600;
    return {
      accessToken: nickname,
      expiresIn,
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString().slice(0, 19),
    };
  };

  if (req.method === 'POST' && req.url === '/api/auth/reissue') {
    const refreshToken = req.headers.cookie?.match(/(?:^|;\s*)refreshToken=([^;]+)/)?.[1];
    if (!refreshToken) {
      return sendJson(401, {
        success: false,
        errorCode: 'REFRESH_TOKEN_REQUIRED',
        data: null,
        message: 'Refresh Token이 필요합니다.',
      });
    }
    const memberId = Number(refreshToken.split('-')[1]);
    const saved = refreshTokens.get(memberId);
    // 회전으로 폐기됐거나 다른 기기 로그인으로 덮어쓴 토큰 포함
    if (!saved || saved.token !== refreshToken) {
      return sendJson(401, {
        success: false,
        errorCode: 'INVALID_REFRESH_TOKEN',
        data: null,
        message: '유효하지 않은 Refresh Token입니다.',
      });
    }
    return sendJson(200, {
      success: true,
      data: issueTokens(memberId, saved.nickname),
      message: '토큰 재발급 요청이 성공했습니다.',
    });
  }

  if (req.method === 'POST' && req.url === '/api/auth/login') {
    return readJson<LoginRequest>(({ loginId, password }) => {
      if (!isText(loginId) || !isText(password)) {
        return sendJson(400, {
          success: false,
          errorCode: 'BAD_REQUEST',
          data: null,
          message: !isText(loginId)
            ? 'loginId: 아이디는 필수입니다.'
            : 'password: 비밀번호는 필수입니다.',
        });
      }
      const account = accounts.get(loginId.toLowerCase());
      if (!account || account.password !== password) {
        return sendJson(401, {
          success: false,
          errorCode: 'INVALID_CREDENTIALS',
          data: null,
          message: '아이디 또는 비밀번호가 올바르지 않습니다.',
        });
      }
      sendAuthToken(200, account.memberId, account.nickname, '로그인 요청이 성공했습니다.');
    });
  }

  if (req.method === 'POST' && req.url === '/api/auth/social/login') {
    return readJson<SocialLoginRequest>(({ provider, authorizationCode }) => {
      if (!isText(provider) || !isText(authorizationCode)) {
        return sendJson(400, {
          success: false,
          errorCode: 'BAD_REQUEST',
          data: null,
          message: !isText(provider)
            ? 'provider: 소셜 로그인 구분은 필수입니다.'
            : 'authorizationCode: 인가코드는 필수입니다.',
        });
      }
      if (provider !== 'KAKAO') {
        return sendJson(400, {
          success: false,
          errorCode: 'UNSUPPORTED_PROVIDER',
          data: null,
          message: '지원하지 않는 소셜 로그인입니다.',
        });
      }
      if (authorizationCode === 'invalid') {
        return sendJson(401, {
          success: false,
          errorCode: 'INVALID_AUTHORIZATION_CODE',
          data: null,
          message: '유효하지 않은 인가코드입니다.',
        });
      }
      const member = socialMembers.get(authorizationCode);
      if (member) {
        return sendAuthToken(
          200,
          member.memberId,
          member.nickname,
          '소셜 로그인 요청이 성공했습니다.',
          {
            isNewUser: false,
          },
        );
      }
      sendJson(200, {
        success: true,
        data: { isNewUser: true, registerToken: `${REGISTER_TOKEN_PREFIX}${authorizationCode}` },
        message: '소셜 로그인 요청이 성공했습니다.',
      });
    });
  }

  if (req.method === 'POST' && req.url === '/api/auth/social/signup') {
    return readJson<SocialSignupRequest>(({ registerToken, nickname, name, age }) => {
      if (!isText(registerToken) || !isText(nickname)) {
        return sendJson(400, {
          success: false,
          errorCode: 'BAD_REQUEST',
          data: null,
          message: !isText(registerToken)
            ? 'registerToken: 가입 토큰은 필수입니다.'
            : 'nickname: 닉네임은 필수입니다.',
        });
      }
      if (!registerToken.startsWith(REGISTER_TOKEN_PREFIX)) {
        return sendJson(401, {
          success: false,
          errorCode: 'INVALID_REGISTER_TOKEN',
          data: null,
          message: '유효하지 않거나 만료된 가입 토큰입니다.',
        });
      }
      const socialId = registerToken.slice(REGISTER_TOKEN_PREFIX.length);
      if (socialMembers.has(socialId)) {
        return sendJson(409, {
          success: false,
          errorCode: 'ALREADY_REGISTERED',
          data: null,
          message: '이미 가입된 소셜 계정입니다.',
        });
      }
      if (isNicknameTaken(nickname)) {
        return sendJson(409, {
          success: false,
          errorCode: 'DUPLICATE_NICKNAME',
          data: null,
          message: '이미 사용 중인 닉네임입니다.',
        });
      }
      const memberId = nextMemberId++;
      memberIds.set(nickname, memberId);
      saveProfile(memberId, name, age);
      socialMembers.set(socialId, { memberId, nickname });
      sendAuthToken(201, memberId, nickname, '소셜 회원가입 요청이 성공했습니다.');
    });
  }

  if (req.method === 'POST' && req.url === '/api/auth/signup') {
    return readJson<SignupRequest>(({ loginId, password = '', nickname, name, age }) => {
      if (!isText(loginId) || !isText(nickname) || typeof password !== 'string') {
        return sendJson(400, {
          success: false,
          errorCode: 'BAD_REQUEST',
          data: null,
          message: !isText(loginId)
            ? 'loginId: 아이디는 필수입니다.'
            : !isText(nickname)
              ? 'nickname: 닉네임은 필수입니다.'
              : 'password: 비밀번호는 문자열이어야 합니다.',
        });
      }
      if (accounts.has(loginId.toLowerCase())) {
        return sendJson(409, {
          success: false,
          errorCode: 'DUPLICATE_LOGIN_ID',
          data: null,
          message: '이미 사용 중인 아이디입니다.',
        });
      }
      if (isNicknameTaken(nickname)) {
        return sendJson(409, {
          success: false,
          errorCode: 'DUPLICATE_NICKNAME',
          data: null,
          message: '이미 사용 중인 닉네임입니다.',
        });
      }

      const memberId = nextMemberId++;
      memberIds.set(nickname, memberId);
      saveProfile(memberId, name, age);
      accounts.set(loginId.toLowerCase(), { password, memberId, nickname });
      sendAuthToken(201, memberId, nickname, '회원가입 요청이 성공했습니다.');
    });
  }
  res.writeHead(404).end();
});

const wss = new WebSocketServer({
  server,
  path: '/ws',
  handleProtocols: (protocols) => [...protocols][0] ?? false,
});

wss.on('connection', (ws) => {
  const client: Client = {
    ws,
    authenticated: false,
    memberId: 0,
    nickname: '',
    subscriptions: new Map(),
    inPlaza: false,
    lastMoveAt: 0,
  };
  clients.add(client);

  ws.on('message', (data) => {
    for (const frame of parseFrames(data.toString())) {
      if (ws.readyState !== WebSocket.OPEN) break;
      handleFrame(client, frame);
    }
  });

  ws.on('error', (error) => {
    console.error(`연결 오류: ${client.nickname || '(미인증)'}`, error.message);
  });

  ws.on('close', () => {
    leavePlaza(client);
    clients.delete(client);
    if (client.nickname) console.log(`연결 종료: ${client.nickname}`);
  });
});

server.listen(PORT, () => {
  console.log(`목업 서버 실행 중`);
  console.log(`웹소켓: ws://localhost:${PORT}/ws`);
  console.log(`스냅샷: http://localhost:${PORT}/api/plaza/participants`);
});
