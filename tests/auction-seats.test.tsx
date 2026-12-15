import assert from 'node:assert/strict';
import test from 'node:test';
import { AUCTION_SEATS, SEAT_PRIORITY, assignSeats } from '../src/utils/auctionSeats';

test('seats spread by priority, stay stable, free on leave, dedupe and cap at the chair count', () => {
  assert.equal(AUCTION_SEATS.length, 20);
  assert.deepEqual(
    [...SEAT_PRIORITY].sort((a, b) => a - b),
    [...Array(20).keys()],
  );
  const first = assignSeats(new Map(), ['a', 'b', 'c', 'b']);
  assert.deepEqual(
    [...first],
    [
      ['a', 9],
      ['b', 17],
      ['c', 1],
    ],
    'three rows, not one',
  );
  const afterLeave = assignSeats(first, ['a', 'c']);
  assert.deepEqual(
    [...afterLeave],
    [
      ['a', 9],
      ['c', 1],
    ],
  );
  const afterJoin = assignSeats(afterLeave, ['a', 'c', 'd']);
  assert.equal(afterJoin.get('d'), 17, 'new member takes the best free seat');
  assert.equal(afterJoin.get('c'), 1, 'existing member keeps the seat');
  assert.deepEqual(assignSeats(afterJoin, ['a', 'c', 'd']), afterJoin, 'deterministic');
  const crowd = assignSeats(
    new Map(),
    Array.from({ length: 25 }, (_, i) => `m${i}`),
  );
  assert.equal(crowd.size, 20);
  assert.equal(new Set(crowd.values()).size, 20);
});
