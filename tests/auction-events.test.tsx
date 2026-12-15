import assert from 'node:assert/strict';
import test from 'node:test';
import { applyParticipantEvent, type AuctionEvent } from '../src/utils/auctionEvents';

const ev = (type: string, extra: Record<string, unknown>): AuctionEvent => ({
  type,
  auctionId: 1,
  ts: 1,
  ...extra,
});

test('roster events are idempotent and fall back to a snapshot on unknown payloads', () => {
  const a = { memberId: 1, nickname: 'a', equippedItem: null };
  const joined = applyParticipantEvent([a], ev('user_joined', { memberId: 2, nickname: 'b' }))!;
  assert.deepEqual(
    joined.map((p) => p.memberId),
    [1, 2],
  );
  const twice = applyParticipantEvent(joined, ev('user_joined', { memberId: 2, nickname: 'b' }))!;
  assert.equal(twice.length, 2, 'duplicate join does not duplicate the member');
  assert.deepEqual(applyParticipantEvent(twice, ev('user_left', { memberId: 2 })), [a]);
  assert.deepEqual(applyParticipantEvent([a], ev('user_left', { memberId: 9 })), [a]);
  assert.equal(applyParticipantEvent([a], ev('user_joined', { memberId: 3 })), null, 'no nickname');
  assert.equal(applyParticipantEvent([a], ev('user_left', {})), null, 'no memberId');
});
