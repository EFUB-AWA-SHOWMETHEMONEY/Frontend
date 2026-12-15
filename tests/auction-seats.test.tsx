import assert from 'node:assert/strict';
import test from 'node:test';
import { AUCTION_SEATS, assignSeats } from '../src/utils/auctionSeats';

test('seats stay stable, free on leave, dedupe and cap at the chair count', () => {
  assert.equal(AUCTION_SEATS.length, 20);
  const first = assignSeats(new Map(), ['a', 'b', 'c', 'b']);
  assert.deepEqual(
    [...first],
    [
      ['a', 0],
      ['b', 1],
      ['c', 2],
    ],
  );
  const afterLeave = assignSeats(first, ['a', 'c']);
  assert.deepEqual(
    [...afterLeave],
    [
      ['a', 0],
      ['c', 2],
    ],
  );
  const afterJoin = assignSeats(afterLeave, ['a', 'c', 'd']);
  assert.equal(afterJoin.get('d'), 1, 'new member takes the freed seat');
  assert.equal(afterJoin.get('c'), 2, 'existing member keeps the seat');
  const crowd = assignSeats(
    new Map(),
    Array.from({ length: 25 }, (_, i) => `m${i}`),
  );
  assert.equal(crowd.size, 20);
});
