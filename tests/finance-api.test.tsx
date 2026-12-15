import assert from 'node:assert/strict';
import test from 'node:test';
import { hashPrivateBid, makePrivateCommit } from '../src/utils/privateBid';
import { parseAuctionEvent } from '../src/utils/auctionEvents';
import { requireMoney, serverTime, koreanDateTime } from '../src/api/finance';
import { apiClient } from '../src/api/client';
import { auctionApi } from '../src/api/auction';
test('private commit uses canonical colon payload and random 128-bit salt', async () => {
  assert.equal(
    await hashPrivateBid(1500, '0123456789abcdef0123456789abcdef'),
    '15b7b4defdac1437d78a0e12d7be416478c8859538a7f975dbd2ee241642b961',
  );
  const a = await makePrivateCommit(1500),
    b = await makePrivateCommit(1500);
  assert.match(a.salt, /^[a-f0-9]{32}$/);
  assert.notEqual(a.salt, b.salt);
  assert.equal(a.hash, await hashPrivateBid(a.amount, a.salt));
});
test('money and timezone boundaries reject rounding and remain KST', () => {
  for (const value of [NaN, Infinity, -1, 1.2, Number.MAX_SAFE_INTEGER + 1, null, '500'])
    assert.throws(() => requireMoney(value));
  assert.equal(koreanDateTime(new Date('2026-12-15T00:00:00Z')), '2026-12-15T09:00:00');
  assert.equal(serverTime('2026-12-15T09:00:00'), Date.parse('2026-12-15T00:00:00Z'));
});
test('unrelated or malformed socket messages cannot determine results', () => {
  assert.equal(parseAuctionEvent('{', 1), null);
  assert.equal(parseAuctionEvent('{"type":"auction_closed","auctionId":2,"ts":1}', 1), null);
  assert.equal(parseAuctionEvent('{"type":"auction_closed","auctionId":1}', 1), null);
});
test('auction transport uses plural endpoints and private commit never sends amount or salt', async () => {
  const previous = apiClient.defaults.adapter;
  const requests: { url?: string; data: unknown; method?: string }[] = [];
  apiClient.defaults.adapter = async (config) => {
    requests.push({
      url: config.url,
      method: config.method,
      data: config.data ? JSON.parse(config.data) : null,
    });
    return {
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: {
        success: true,
        data: {
          bidId: 1,
          auctionId: 42,
          bidderId: 1,
          currentPrice: 1500,
          commitDeadline: '2026-12-15T10:00:00',
          revealedAmount: 1500,
        },
      },
    };
  };
  try {
    await auctionApi.commit(42, 'abc');
    await auctionApi.reveal(42, 1500, 'salt');
    await auctionApi.bid(42, 1500);
    assert.deepEqual(requests[0], {
      url: '/api/auctions/42/private/bids',
      method: 'post',
      data: { commitHash: 'abc' },
    });
    assert.equal(requests[1].url, '/api/auctions/42/private/bids/reveal');
    assert.deepEqual(requests[2].data, { amount: 1500 });
  } finally {
    apiClient.defaults.adapter = previous;
  }
});

test('malformed successful payment response never becomes a success', async () => {
  const old = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async (config) => ({
    config,
    status: 200,
    statusText: 'OK',
    headers: {},
    data: { success: true, data: null },
  });
  try {
    await assert.rejects(auctionApi.commit(42, 'abc'));
    await assert.rejects(auctionApi.bid(42, 1500));
  } finally {
    apiClient.defaults.adapter = old;
  }
});

test('refreshFinance invalidates header balance and notification badge', async () => {
  const { QueryClient } = await import('@tanstack/react-query');
  const { refreshFinance } = await import('../src/api/finance');
  const client = new QueryClient();
  for (const key of [['members', 'me', 'money'], ['notifications']])
    client.setQueryData(key, {});
  await refreshFinance(client);
  for (const key of [['members', 'me', 'money'], ['notifications']])
    assert.equal(client.getQueryState(key)?.isInvalidated, true, key.join('/'));
});
