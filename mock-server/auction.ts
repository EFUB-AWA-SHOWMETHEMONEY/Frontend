import { createHash } from 'node:crypto';
import type { Ctx, Route } from './http';
import { clients, sendTo, type Client } from './socket/clients';
import { currentNickname, INITIAL_MONEY, moneys } from './store';
import { isInt, isText, parseJsonObject, toKstDateTime } from './utils';

// 목업 경매: 경매방 실시간 계약 검증용 최소 구현 (2026-11-23 확정 사항 기준, 이벤트 payload는 가정)
type Status = 'READY' | 'OPEN' | 'CLOSED' | 'FAILED';
interface Auction {
  auctionId: number;
  type: 'PUBLIC' | 'PRIVATE';
  status: Status;
  startPrice: number;
  itemId: number;
  itemName: string;
  readyStartTime: number;
  openStartTime: number | null;
  commitDeadline: number | null;
  revealDeadline: number | null;
  /** 현재 방에 접속한 참가자 */
  room: Map<number, string>;
  bids: { bidId: number; bidderId: number; nickname: string; amount: number; at: number }[];
  commits: Map<number, { bidId: number; hash: string; revealed: number | null; at: number }>;
}

const OPEN_MS = 10 * 60 * 1000;
const REVEAL_MS = 3 * 60 * 1000;
const SOFT_CLOSE_MS = 10 * 1000;
const MAX_OPEN_MS = 13 * 60 * 1000;
const ITEMS: Record<number, { name: string; image: string; price: number }> = {
  101: { name: '마법사 모자', image: '/assets/items/pixelated/hat-wizard.svg', price: 1000 },
  102: { name: '왕관', image: '/assets/items/pixelated/hat-crown.svg', price: 1500 },
};
let seq = 1;
export const auctions = new Map<number, Auction>();
export function resetAuctions() {
  auctions.clear();
  const now = Date.now();
  for (const [auctionId, type, itemId] of [
    [1, 'PUBLIC', 101],
    [2, 'PRIVATE', 102],
  ] as const)
    auctions.set(auctionId, {
      auctionId,
      type,
      status: 'READY',
      startPrice: 1000,
      itemId,
      itemName: ITEMS[itemId].name,
      readyStartTime: now,
      openStartTime: null,
      commitDeadline: null,
      revealDeadline: null,
      room: new Map(),
      bids: [],
      commits: new Map(),
    });
}
resetAuctions();

export const auctionTopic = (id: number) => `/topic/auctions/${id}`;
const CHAT_DEST = /^\/app\/auctions\/(\d+)\/chat$/;
const TOPIC = /^\/topic\/auctions\/(\d+)$/;

function broadcast(auction: Auction, payload: Record<string, unknown>) {
  const event = { auctionId: auction.auctionId, ts: Date.now(), ...payload };
  for (const client of clients) sendTo(client, auctionTopic(auction.auctionId), event);
}
const subscribed = (client: Client, id: number) =>
  [...client.subscriptions.values()].includes(auctionTopic(id));
const highest = (a: Auction) => a.bids.at(-1);
const money = (memberId: number) => moneys.get(memberId) ?? INITIAL_MONEY;

// ── STOMP 훅 (socket/index.ts) ─────────────────────────────
/** 구독 = 실제 입장. 같은 회원의 중복 구독·재연결은 한 번만 user_joined. */
export function onAuctionSubscribe(client: Client, destination: string) {
  const auction = auctions.get(Number(TOPIC.exec(destination)?.[1]));
  if (!auction || auction.room.has(client.memberId)) return;
  auction.room.set(client.memberId, client.nickname);
  broadcast(auction, {
    type: 'user_joined',
    memberId: client.memberId,
    nickname: client.nickname,
    equippedItem: null,
    participantCount: auction.room.size,
  });
}
/** 구독 해제·연결 끊김: 방에서 빠지며 user_left 한 번 (퇴장 API와 중복 발행 없음). */
export function onAuctionUnsubscribe(client: Client, destination: string) {
  const auction = auctions.get(Number(TOPIC.exec(destination)?.[1]));
  if (!auction || subscribed(client, auction.auctionId)) return;
  const stillConnected = [...clients].some(
    (c) => c !== client && c.memberId === client.memberId && subscribed(c, auction.auctionId),
  );
  if (stillConnected || !auction.room.delete(client.memberId)) return;
  broadcast(auction, {
    type: 'user_left',
    memberId: client.memberId,
    participantCount: auction.room.size,
  });
}
export function onAuctionSend(client: Client, destination: string, body: string): boolean {
  const auction = auctions.get(Number(CHAT_DEST.exec(destination)?.[1]));
  if (!auction) return false;
  const text = parseJsonObject(body)?.text;
  if (
    !auction.room.has(client.memberId) ||
    auction.status === 'CLOSED' ||
    auction.status === 'FAILED'
  )
    return true;
  if (!isText(text) || text.length > 100) return true;
  broadcast(auction, {
    type: 'auction_chat',
    memberId: client.memberId,
    nickname: client.nickname,
    text,
  });
  return true;
}

// ── 개발용 제어 (명세 외, 목업 전용) ─────────────────────────
export function openAuction(auction: Auction, durationMs = OPEN_MS) {
  const now = Date.now();
  auction.status = 'OPEN';
  auction.openStartTime = now;
  auction.commitDeadline = now + durationMs;
  auction.revealDeadline = auction.type === 'PRIVATE' ? auction.commitDeadline + REVEAL_MS : null;
  broadcast(auction, {
    type: 'auction_opened',
    auctionType: auction.type,
    commitDeadline: auction.commitDeadline,
    revealDeadline: auction.revealDeadline,
  });
}
/** Public은 입찰 때 이미 차감. Private은 마감 때 낙찰자 차감, 잔액 부족이면 다음 후보. */
export function closeAuction(auction: Auction) {
  let winner: { memberId: number; amount: number } | null = null;
  if (auction.type === 'PUBLIC') {
    const top = highest(auction);
    if (top) winner = { memberId: top.bidderId, amount: top.amount };
  } else {
    const candidates = [...auction.commits]
      .filter(([, c]) => c.revealed !== null)
      .sort(([, a], [, b]) => b.revealed! - a.revealed! || a.at - b.at || a.bidId - b.bidId);
    for (const [memberId, c] of candidates)
      if (money(memberId) >= c.revealed!) {
        moneys.set(memberId, money(memberId) - c.revealed!);
        winner = { memberId, amount: c.revealed! };
        break;
      }
  }
  auction.status = winner ? 'CLOSED' : 'FAILED';
  broadcast(auction, {
    type: 'auction_closed',
    status: winner ? 'SUCCESS' : 'FAILED',
    winnerId: winner?.memberId ?? null,
    finalPrice: winner?.amount ?? null,
  });
}

// ── REST ───────────────────────────────────────────────
function withAuction(
  ctx: Ctx,
  handle: (a: Auction, me: { memberId: number; nickname: string }) => void,
) {
  const auth = ctx.authMember();
  if (!auth) return;
  const auction = auctions.get(Number(ctx.params.auctionId));
  if (!auction) return ctx.fail(404, 'AUCTION_NOT_FOUND', '경매를 찾을 수 없습니다.');
  handle(auction, {
    memberId: auth.memberId,
    nickname: currentNickname(auth.token, auth.memberId),
  });
}
const ended = (a: Auction) => a.status === 'CLOSED' || a.status === 'FAILED';
const joinInfo = (a: Auction) => ({
  auctionId: a.auctionId,
  type: a.type,
  status: a.status,
  startPrice: a.startPrice,
  currentPrice: highest(a)?.amount ?? null,
  currentParticipants: a.room.size,
  maxParticipants: 20,
  readyStartTime: toKstDateTime(a.readyStartTime),
  entryDeadline: null,
  commitDeadline: a.commitDeadline ? toKstDateTime(a.commitDeadline) : null,
  revealDeadline: a.revealDeadline ? toKstDateTime(a.revealDeadline) : null,
});

export const auctionRoutes: Route[] = [
  {
    method: 'GET',
    path: '/api/auctions',
    handle: (ctx) => {
      if (!ctx.authMember()) return;
      const list = [...auctions.values()].filter((a) => !ended(a));
      ctx.ok(
        {
          totalCount: list.length,
          auctions: list.map((a) => ({
            auctionId: a.auctionId,
            type: a.type,
            status: a.status,
            startPrice: a.startPrice,
            readyStartTime: toKstDateTime(a.readyStartTime),
            entryDeadline: null,
            itemInfo: {
              inventoryId: a.itemId,
              itemName: a.itemName,
              imageUrl: ITEMS[a.itemId].image,
            },
            auctionOwner: { memberId: null, nickname: '목업 판매자' },
          })),
        },
        '경매 목록 조회 요청이 성공했습니다.',
      );
    },
  },
  {
    method: 'POST',
    path: '/api/auctions/:auctionId/join',
    handle: (ctx) =>
      withAuction(ctx, (a) =>
        ended(a)
          ? ctx.fail(400, 'ALREADY_ENDED', '이미 종료된 경매입니다.')
          : ctx.ok(joinInfo(a), '경매 입장 요청이 성공했습니다.'),
      ),
  },
  {
    method: 'POST',
    path: '/api/auctions/:auctionId/leave',
    handle: (ctx) =>
      withAuction(ctx, (a, me) => {
        if (ended(a)) return ctx.fail(400, 'ALREADY_ENDED', '이미 종료된 경매입니다.');
        if (a.room.delete(me.memberId))
          broadcast(a, { type: 'user_left', memberId: me.memberId, participantCount: a.room.size });
        ctx.ok(null, '경매 퇴장 요청이 성공했습니다.');
      }),
  },
  {
    method: 'GET',
    path: '/api/auctions/:auctionId/participants',
    handle: (ctx) =>
      withAuction(ctx, (a, me) => {
        if (!a.room.has(me.memberId))
          return ctx.fail(
            400,
            'NOT_IN_AUCTION_ROOM',
            '경매방에 입장한 사용자만 조회할 수 있습니다.',
          );
        ctx.ok(
          {
            snapshotAt: Date.now(),
            auctionId: a.auctionId,
            auctionItem: {
              itemId: a.itemId,
              itemImageUrl: ITEMS[a.itemId].image,
              startPrice: a.startPrice,
              currentPrice: highest(a)?.amount ?? null,
            },
            participantCount: a.room.size,
            participants: [...a.room].map(([memberId, nickname]) => ({
              memberId,
              nickname,
              equippedItem: null,
            })),
          },
          '경매방 참여자 조회 요청이 성공했습니다.',
        );
      }),
  },
  {
    method: 'GET',
    path: '/api/auctions/:auctionId/public/bids/highest',
    handle: (ctx) =>
      withAuction(ctx, (a) => {
        const top = highest(a);
        ctx.ok(
          {
            auctionId: a.auctionId,
            currentPrice: top?.amount ?? a.startPrice,
            highestBidderId: top?.bidderId ?? null,
            highestBidderNickname: top?.nickname ?? null,
            bidCount: a.bids.length,
            lastBidAt: top ? toKstDateTime(top.at) : null,
            commitDeadline: a.commitDeadline ? toKstDateTime(a.commitDeadline) : null,
          },
          '최고 입찰 조회 요청이 성공했습니다.',
        );
      }),
  },
  {
    method: 'POST',
    path: '/api/auctions/:auctionId/public/bids',
    handle: (ctx) =>
      withAuction(ctx, (a, me) =>
        ctx.readJson<{ amount: number }>(({ amount }) => {
          const now = Date.now();
          const top = highest(a);
          if (a.status !== 'OPEN' || !a.commitDeadline || now >= a.commitDeadline)
            return ctx.fail(400, 'AUCTION_NOT_BIDDABLE', '입찰할 수 없는 경매입니다.');
          if (!a.room.has(me.memberId))
            return ctx.fail(
              403,
              'NOT_AUCTION_PARTICIPANT',
              '경매에 참여한 사용자만 이용할 수 있습니다.',
            );
          if (top?.bidderId === me.memberId)
            return ctx.fail(400, 'ALREADY_HIGHEST_BIDDER', '이미 최고 입찰자입니다.');
          if (!isInt(amount) || (top ? amount <= top.amount : amount < a.startPrice))
            return ctx.fail(400, 'BID_TOO_LOW', '입찰 금액이 너무 낮습니다.');
          if (money(me.memberId) < amount)
            return ctx.fail(400, 'INSUFFICIENT_BALANCE', '보유 화폐가 부족합니다.');
          // 입찰 즉시 차감, 밀려난 최고 입찰자에게 즉시 반환
          moneys.set(me.memberId, money(me.memberId) - amount);
          if (top) moneys.set(top.bidderId, money(top.bidderId) + top.amount);
          if (a.commitDeadline - now <= SOFT_CLOSE_MS)
            a.commitDeadline = Math.min(
              a.commitDeadline + SOFT_CLOSE_MS,
              a.openStartTime! + MAX_OPEN_MS,
            );
          const bid = {
            bidId: seq++,
            bidderId: me.memberId,
            nickname: me.nickname,
            amount,
            at: now,
          };
          a.bids.push(bid);
          broadcast(a, {
            type: 'bid_accepted',
            bidderId: me.memberId,
            nickname: me.nickname,
            price: amount,
            newDeadline: a.commitDeadline,
          });
          ctx.ok(
            {
              bidId: bid.bidId,
              auctionId: a.auctionId,
              bidderId: me.memberId,
              amount,
              currentPrice: amount,
              commitDeadline: toKstDateTime(a.commitDeadline),
            },
            'Public 입찰 요청이 성공했습니다.',
          );
        }),
      ),
  },
  {
    method: 'POST',
    path: '/api/auctions/:auctionId/private/bids',
    handle: (ctx) =>
      withAuction(ctx, (a, me) =>
        ctx.readJson<{ commitHash: string }>(({ commitHash }) => {
          if (a.type !== 'PRIVATE' || a.status !== 'OPEN' || Date.now() >= a.commitDeadline!)
            return ctx.fail(400, 'AUCTION_NOT_BIDDABLE', '입찰할 수 없는 경매입니다.');
          if (!a.room.has(me.memberId))
            return ctx.fail(
              403,
              'NOT_AUCTION_PARTICIPANT',
              '경매에 참여한 사용자만 이용할 수 있습니다.',
            );
          if (typeof commitHash !== 'string' || !/^[a-f0-9]{64}$/.test(commitHash))
            return ctx.badRequest('commitHash: 형식이 올바르지 않습니다.');
          const previous = a.commits.has(me.memberId);
          const commit = { bidId: seq++, hash: commitHash, revealed: null, at: Date.now() };
          a.commits.set(me.memberId, commit);
          // 금액 비공개: 커밋은 방에 알리지 않음
          ctx.ok(
            {
              bidId: commit.bidId,
              auctionId: a.auctionId,
              bidderId: me.memberId,
              committedAt: toKstDateTime(commit.at),
              previousBidInvalidated: previous,
            },
            'Private 입찰 요청이 성공했습니다.',
          );
        }),
      ),
  },
  {
    method: 'POST',
    path: '/api/auctions/:auctionId/private/bids/reveal',
    handle: (ctx) =>
      withAuction(ctx, (a, me) =>
        ctx.readJson<{ amount: number; salt: string }>(({ amount, salt }) => {
          const commit = a.commits.get(me.memberId);
          const now = Date.now();
          if (!commit || now < a.commitDeadline! || now >= a.revealDeadline!)
            return ctx.fail(400, 'REVEAL_NOT_ALLOWED', '지금은 공개할 수 없습니다.');
          const hash = createHash('sha256').update(`${amount}:${salt}`).digest('hex');
          if (!isInt(amount) || hash !== commit.hash)
            return ctx.fail(400, 'COMMIT_MISMATCH', '입찰 정보가 일치하지 않습니다.');
          commit.revealed = amount;
          ctx.ok(
            {
              bidId: commit.bidId,
              auctionId: a.auctionId,
              bidderId: me.memberId,
              revealedAmount: amount,
              revealedAt: toKstDateTime(now),
            },
            '입찰 공개 요청이 성공했습니다.',
          );
        }),
      ),
  },
  {
    method: 'GET',
    path: '/api/items/:itemId',
    handle: (ctx) => {
      if (!ctx.authMember()) return;
      const id = Number(ctx.params.itemId);
      const item = ITEMS[id];
      if (!item) return ctx.fail(404, 'ITEM_NOT_FOUND', '아이템을 찾을 수 없습니다.');
      ctx.ok(
        {
          itemId: id,
          name: item.name,
          imageUrl: item.image,
          price: item.price,
          description: '목업 경매 아이템',
          grade: 'NORMAL',
          isEquipped: false,
          forSale: false,
        },
        '아이템 조회 요청이 성공했습니다.',
      );
    },
  },
  // 개발용: ?seconds=60 으로 진행 시간 지정. 실제 서버는 스케줄러가 처리.
  {
    method: 'POST',
    path: '/api/dev/auctions/:auctionId/open',
    handle: (ctx) =>
      withAuction(ctx, (a) => {
        if (a.status !== 'READY')
          return ctx.fail(400, 'NOT_READY', 'READY 경매만 시작할 수 있습니다.');
        const seconds = Number(ctx.searchParams.get('seconds'));
        openAuction(a, seconds > 0 ? seconds * 1000 : OPEN_MS);
        ctx.ok(joinInfo(a), '목업 경매를 시작했습니다.');
      }),
  },
  {
    method: 'POST',
    path: '/api/dev/auctions/:auctionId/close',
    handle: (ctx) =>
      withAuction(ctx, (a) => {
        if (a.status !== 'OPEN')
          return ctx.fail(400, 'NOT_OPEN', 'OPEN 경매만 종료할 수 있습니다.');
        closeAuction(a);
        ctx.ok(joinInfo(a), '목업 경매를 종료했습니다.');
      }),
  },
  {
    method: 'POST',
    path: '/api/dev/auctions/reset',
    handle: (ctx) => {
      if (!ctx.authMember()) return;
      resetAuctions();
      ctx.ok(null, '목업 경매를 초기화했습니다.');
    },
  },
];

// 스케줄러 대신: 마감(Public commitDeadline, Private revealDeadline)이 지나면 종료. 소프트클로즈 30초 규칙은 생략.
setInterval(() => {
  const now = Date.now();
  for (const a of auctions.values())
    if (a.status === 'OPEN' && now >= (a.type === 'PUBLIC' ? a.commitDeadline! : a.revealDeadline!))
      closeAuction(a);
}, 1000).unref();
