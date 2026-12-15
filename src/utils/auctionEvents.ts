import { auctionSocket } from '../api/auctionSocket';
import type { AuctionParticipant } from '../api/auction';
import type { MockAuctionMessage } from '../types/auctionMock';
/** Contract boundary: unknown payloads must never determine settlement. */
export interface AuctionEvent {
  type: string;
  auctionId: number;
  ts: number;
  [key: string]: unknown;
}
export function parseAuctionEvent(body: string, auctionId: number): AuctionEvent | null {
  try {
    const e = JSON.parse(body) as AuctionEvent;
    return e &&
      (e.auctionId === undefined || e.auctionId === auctionId) &&
      typeof e.type === 'string' &&
      typeof e.ts === 'number' &&
      Number.isFinite(e.ts)
      ? { ...e, auctionId }
      : null;
  } catch {
    return null;
  }
}

const { events } = auctionSocket;

/** Incremental roster update; null means the payload is not enough and a snapshot is needed. */
export function applyParticipantEvent(
  list: readonly AuctionParticipant[],
  e: AuctionEvent,
): AuctionParticipant[] | null {
  if (typeof e.memberId !== 'number') return null;
  if (e.type === events.left) return list.filter((p) => p.memberId !== e.memberId);
  if (e.type !== events.joined || typeof e.nickname !== 'string') return null;
  const joined: AuctionParticipant = {
    memberId: e.memberId,
    nickname: e.nickname,
    equippedItem:
      e.equippedItem && typeof e.equippedItem === 'object'
        ? (e.equippedItem as AuctionParticipant['equippedItem'])
        : null,
  };
  return list.some((p) => p.memberId === e.memberId)
    ? list.map((p) => (p.memberId === e.memberId ? joined : p))
    : [...list, joined];
}

/** Chat event → message, or null for an unknown payload. Same id for a redelivered event. */
export function toChatMessage(e: AuctionEvent): MockAuctionMessage | null {
  const text = e.text ?? e.content;
  if (
    e.type !== events.chat ||
    typeof text !== 'string' ||
    typeof e.memberId !== 'number' ||
    typeof e.nickname !== 'string'
  )
    return null;
  return {
    messageId: `${e.ts}:${e.memberId}:${text}`,
    auctionId: String(e.auctionId),
    senderId: String(e.memberId),
    senderName: e.nickname,
    content: text,
    createdAt: new Date(e.ts).toISOString(),
  };
}

export function appendChat(messages: readonly MockAuctionMessage[], message: MockAuctionMessage) {
  return messages.some((m) => m.messageId === message.messageId)
    ? messages
    : [...messages, message].slice(-200);
}
