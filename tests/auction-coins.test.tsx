import assert from 'node:assert/strict';
import test from 'node:test';
import { MOCK_AUCTION_MEMBER_ID as ME } from '../src/constants/auctionMock';
import { createAuctionStore } from '../src/stores/auctionStore';
import { createMemberStore } from '../src/stores/memberStore';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

async function setup(balance: number) {
  let t = Date.parse('2026-12-15T10:00:00+09:00');
  const member = createMemberStore(memoryStorage());
  await member.persist.rehydrate();
  member.setState({ balance });
  const store = createAuctionStore(() => new Date(t), {
    memberId: ME,
    holdAuctionBid: (id, amount) => member.getState().holdAuctionBid(id, amount),
    releaseAuctionHold: (id) => member.getState().releaseAuctionHold(id),
    settleAuctionWin: (id, amount, type) => member.getState().settleAuctionWin(id, amount, type),
  });
  const bid = (auctionId: string, bidderId: string, value: number) =>
    store
      .getState()
      .submitBid(
        { auctionId, bidderId, requestId: crypto.randomUUID(), value: String(value) },
        bidderId === ME ? () => member.getState() : () => ({ hydrated: true, balance: 1e9 }),
      ).ok;
  const close = () => {
    t += 10 * 60 * 1000;
    store.getState().finishExpiredAuctions();
  };
  const result = (id: string) => store.getState().results.find((r) => r.auctionId === id);
  return { member, store, bid, close, result, balance: () => member.getState().balance };
}

test('public: deduct on bid, refund when outbid, no second charge on win', async () => {
  const s = await setup(5000);
  assert.equal(s.bid('auction-001', ME, 500), false, 'below start price');
  assert.equal(s.balance(), 5000, 'failed bid never deducts');
  assert.equal(s.bid('auction-001', ME, 1200), true);
  assert.equal(s.balance(), 3800);
  assert.equal(s.bid('auction-001', 'rival', 1300), true);
  assert.equal(s.balance(), 5000, 'outbid refund');
  assert.equal(s.bid('auction-001', ME, 9999), false, 'insufficient balance');
  assert.equal(s.bid('auction-001', ME, 1400), true);
  assert.equal(s.balance(), 3600);
  s.close();
  assert.equal(s.result('auction-001')?.winnerId, ME);
  assert.equal(s.balance(), 3600, 'win does not charge again');
  assert.deepEqual(s.member.getState().auctionHolds, {});
});

test('private: nothing at commit, winner charged once at close, short balance falls to next', async () => {
  const s = await setup(5000);
  s.store.getState().startDemoAuction('auction-002');
  assert.equal(s.bid('auction-002', ME, 2000), true);
  assert.equal(s.bid('auction-002', ME, 2500), true, 're-bid');
  assert.equal(s.balance(), 5000, 'no deduction before close');
  s.close();
  assert.equal(s.result('auction-002')?.winnerId, ME);
  assert.equal(s.balance(), 2500, 'charged once for the effective bid');

  const short = await setup(5000);
  short.store.getState().startDemoAuction('auction-003');
  assert.equal(short.bid('auction-003', ME, 3000), true);
  assert.equal(short.bid('auction-003', 'rival', 2000), true);
  short.member.setState({ balance: 100 });
  short.close();
  assert.equal(short.result('auction-003')?.winnerId, 'rival');
  assert.equal(short.balance(), 100);
});
