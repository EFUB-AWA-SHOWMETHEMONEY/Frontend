/**
 * Real WebSocket tests: two STOMP clients talk to the local mock server over ws://.
 * (Pure state tests live in auction-coins / auction-seats; nothing here mutates client state.)
 */
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { Client, type StompSubscription } from '@stomp/stompjs';
import WebSocket from 'ws';
import { createMockServer } from '../mock-server/server';
import { resetAuctions } from '../mock-server/auction';
import { moneys } from '../mock-server/store';
import { auctionSocket } from '../src/api/auctionSocket';
import type { AuctionParticipant } from '../src/api/auction';
import {
  appendChat,
  applyParticipantEvent,
  parseAuctionEvent,
  toChatMessage,
  type AuctionEvent,
} from '../src/utils/auctionEvents';
import { assignSeats } from '../src/utils/auctionSeats';

const EV = auctionSocket.events;

async function startServer() {
  const server = createMockServer();
  await new Promise<void>((resolve) => server.listen(0, resolve));
  return { server, port: (server.address() as AddressInfo).port };
}

function http(port: number, token: string | null) {
  return async (method: string, path: string, body?: unknown) => {
    const res = await fetch(`http://localhost:${port}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${encodeURIComponent(token)}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- loose JSON in a test helper
    return (await res.json()) as { success: boolean; errorCode?: string; data: any };
  };
}

/** One browser tab: STOMP connection + room subscription + received events. */
function tab(port: number, token: string, auctionId: number) {
  const events: AuctionEvent[] = [];
  let sub: StompSubscription | null = null;
  const client = new Client({
    webSocketFactory: () => new WebSocket(`ws://localhost:${port}/ws`),
    connectHeaders: { Authorization: `Bearer ${encodeURIComponent(token)}` },
    reconnectDelay: 0,
  });
  const subscribe = () =>
    client.subscribe(auctionSocket.topic(auctionId), (m) => {
      const e = parseAuctionEvent(m.body, auctionId);
      if (e) events.push(e);
    });
  return {
    events,
    client,
    connect: () =>
      new Promise<void>((resolve) => {
        client.onConnect = () => {
          sub = subscribe();
          resolve();
        };
        client.activate();
      }),
    subscribeAgain: () => subscribe(),
    unsubscribe: () => sub?.unsubscribe(),
    disconnect: () => client.deactivate(),
    chat: (text: string) =>
      client.publish({
        destination: auctionSocket.chat(auctionId),
        body: auctionSocket.chatBody(text),
      }),
  };
}

async function waitFor<T>(find: () => T | undefined, label: string, ms = 5000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const found = find();
    if (found !== undefined && found !== false) return found;
    if (Date.now() > end) throw new Error(`timeout: ${label}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}
const settle = () => new Promise((r) => setTimeout(r, 150));
const of = (events: AuctionEvent[], type: string, memberId?: number) =>
  events.filter((e) => e.type === type && (memberId === undefined || e.memberId === memberId));

async function members(port: number) {
  const a = await http(port, null)('POST', '/api/auth/login', {
    loginId: 'test',
    password: 'test1234',
  });
  const suffix = randomBytes(3).toString('hex');
  const b = await http(port, null)('POST', '/api/auth/signup', {
    loginId: `ws${suffix}`,
    password: 'pw1234',
    nickname: `둘${suffix}`,
    name: '둘째',
    age: 10,
  });
  assert.ok(a.success && b.success, 'login/signup');
  return [a.data, b.data] as { memberId: number; accessToken: string }[];
}

test('public room over STOMP: join/leave seats, bids, chat, reconnect, dedupe, close', async () => {
  resetAuctions();
  const { server, port } = await startServer();
  const [A, B] = await members(port);
  moneys.set(A.memberId, 5000);
  const apiA = http(port, A.accessToken),
    apiB = http(port, B.accessToken);
  const tabA = tab(port, A.accessToken, 1),
    tabB = tab(port, B.accessToken, 1);
  try {
    // Spec order: join API → subscribe → own user_joined → snapshot
    assert.equal((await apiA('POST', '/api/auctions/1/join')).data.status, 'READY');
    await tabA.connect();
    await waitFor(() => of(tabA.events, EV.joined, A.memberId)[0], 'A own user_joined');
    assert.equal((await apiB('POST', '/api/auctions/1/join')).success, true);
    await tabB.connect();
    await waitFor(() => of(tabA.events, EV.joined, B.memberId)[0], 'A sees B join');

    // Duplicate subscription of the same member: no second user_joined
    const extra = tabB.subscribeAgain();
    await settle();
    assert.equal(of(tabA.events, EV.joined, B.memberId).length, 1, 'joined once');
    // Dropping the extra subscription keeps B in the room (no user_left)
    extra.unsubscribe();
    await settle();
    assert.equal(of(tabA.events, EV.left, B.memberId).length, 0, 'still in the room');

    // Seats driven by received events through the frontend helpers
    let roster: AuctionParticipant[] = [];
    let seats = new Map<string, number>();
    const replay = (from: number) => {
      for (const e of tabA.events.slice(from)) roster = applyParticipantEvent(roster, e) ?? roster;
      seats = assignSeats(
        seats,
        roster.map((p) => String(p.memberId)),
      );
      return tabA.events.length;
    };
    let cursor = replay(0);
    assert.deepEqual([...seats.values()], [9, 17]);
    const snapshot = (await apiA('GET', '/api/auctions/1/participants')).data;
    assert.equal(snapshot.participants.length, 2, 'snapshot without duplicates');

    // Start → both rooms get auction_opened with an epoch-ms deadline
    await apiA('POST', '/api/dev/auctions/1/open?seconds=60');
    const opened = await waitFor(() => of(tabB.events, EV.opened)[0], 'B sees opened');
    assert.equal(typeof opened.commitDeadline, 'number');

    // B bids; A sees it live. A outbids; B is refunded at once (server ledger).
    assert.equal(
      (await apiB('POST', '/api/auctions/1/public/bids', { amount: 1000 })).success,
      true,
    );
    const bid = await waitFor(() => of(tabA.events, EV.bid)[0], 'A sees B bid');
    assert.deepEqual(
      [bid.bidderId, bid.price, typeof bid.newDeadline],
      [B.memberId, 1000, 'number'],
    );
    assert.equal(moneys.get(B.memberId), 0, 'deducted at bid time');
    const again = await apiB('POST', '/api/auctions/1/public/bids', { amount: 1200 });
    assert.equal(again.errorCode, 'ALREADY_HIGHEST_BIDDER');
    assert.equal(
      (await apiA('POST', '/api/auctions/1/public/bids', { amount: 1500 })).success,
      true,
    );
    await waitFor(() => of(tabB.events, EV.bid).length === 2 || undefined, 'B sees A bid');
    assert.equal(moneys.get(B.memberId), 1000, 'outbid refund');
    assert.equal(moneys.get(A.memberId), 3500);

    // Chat: delivered once; a redelivered event does not duplicate the message
    tabA.chat('안녕하세요');
    const chat = await waitFor(() => of(tabB.events, EV.chat)[0], 'B gets chat');
    const message = toChatMessage(chat)!;
    assert.equal(message.content, '안녕하세요');
    assert.equal(appendChat(appendChat([], message), message).length, 1);

    // Disconnect = leaves the room (user_left once); seat freed, A keeps its seat
    await tabB.disconnect();
    await waitFor(() => of(tabA.events, EV.left, B.memberId)[0], 'A sees B left');
    cursor = replay(cursor);
    assert.deepEqual([...seats], [[String(A.memberId), 9]]);

    // Reconnect + resubscribe → back in the room, seat re-assigned by priority
    await tabB.connect();
    await waitFor(() => of(tabA.events, EV.joined, B.memberId)[1], 'A sees B rejoin');
    replay(cursor);
    assert.equal(seats.get(String(B.memberId)), 17);
    assert.equal(seats.get(String(A.memberId)), 9);

    // Close: SUCCESS to A at 1500, no second charge; chat closed afterwards
    await apiA('POST', '/api/dev/auctions/1/close');
    const closed = await waitFor(() => of(tabB.events, EV.closed)[0], 'B sees closed');
    assert.deepEqual(
      [closed.status, closed.winnerId, closed.finalPrice],
      ['SUCCESS', A.memberId, 1500],
    );
    assert.equal(moneys.get(A.memberId), 3500);
    const before = of(tabB.events, EV.chat).length;
    tabA.chat('종료 후');
    await settle();
    assert.equal(of(tabB.events, EV.chat).length, before, 'no chat after close');
    assert.equal((await apiA('POST', '/api/auctions/1/join')).errorCode, 'ALREADY_ENDED');
  } finally {
    await Promise.all([tabA.disconnect(), tabB.disconnect()]);
    server.close();
  }
});

test('private room over STOMP: commit hides amounts, reveal, winner charged at close', async () => {
  resetAuctions();
  const { server, port } = await startServer();
  const [A, B] = await members(port);
  moneys.set(A.memberId, 5000);
  const apiA = http(port, A.accessToken);
  const tabA = tab(port, A.accessToken, 2),
    tabB = tab(port, B.accessToken, 2);
  try {
    await apiA('POST', '/api/auctions/2/join');
    await tabA.connect();
    await tabB.connect();
    // Commit window wide enough for a loaded parallel test run; reveal waits for the server deadline.
    await apiA('POST', '/api/dev/auctions/2/open?seconds=3');
    const opened = await waitFor(() => of(tabA.events, EV.opened)[0], 'opened');
    const salt = randomBytes(16).toString('hex');
    const commitHash = createHash('sha256').update(`2000:${salt}`).digest('hex');
    assert.equal(
      (await apiA('POST', '/api/auctions/2/private/bids', { commitHash })).success,
      true,
    );
    await settle();
    assert.deepEqual(
      [...new Set(tabB.events.map((e) => e.type))].sort(),
      [EV.opened, EV.joined].sort(),
      'commit publishes nothing to other participants',
    );
    assert.equal(moneys.get(A.memberId), 5000, 'nothing deducted at commit');
    await new Promise((r) => setTimeout(r, Number(opened.commitDeadline) - Date.now() + 50));
    const reveal = await apiA('POST', '/api/auctions/2/private/bids/reveal', {
      amount: 2000,
      salt,
    });
    assert.equal(reveal.data.revealedAmount, 2000);
    assert.equal(moneys.get(A.memberId), 5000, 'nothing deducted at reveal');
    await apiA('POST', '/api/dev/auctions/2/close');
    const closed = await waitFor(() => of(tabB.events, EV.closed)[0], 'closed');
    assert.deepEqual(
      [closed.status, closed.winnerId, closed.finalPrice],
      ['SUCCESS', A.memberId, 2000],
    );
    assert.equal(moneys.get(A.memberId), 3000, 'charged once at close');
  } finally {
    await Promise.all([tabA.disconnect(), tabB.disconnect()]);
    server.close();
  }
});
