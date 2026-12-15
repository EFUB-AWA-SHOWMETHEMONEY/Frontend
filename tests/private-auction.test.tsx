import assert from 'node:assert/strict';
import test from 'node:test';
import { apiClient } from '../src/api/client';
import { submitPrivateCommit, revealSavedCommit } from '../src/api/privateAuction';
import { readCommit, saveCommit, hashPrivateBid } from '../src/utils/privateBid';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => map.delete(k),
    clear: () => map.clear(),
  };
}
test('commit persistence, lost response blocking, and reveal reconciliation', async () => {
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'),
    adapter = apiClient.defaults.adapter;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: memoryStorage() });
  const deadlines = {
    commitDeadline: '2020-01-01T00:00:00',
    revealDeadline: '2099-01-01T00:00:00',
  };
  let calls = 0;
  try {
    apiClient.defaults.adapter = async (config) => {
      calls++;
      const vault = readCommit(1, 42);
      assert.ok(vault.pending, 'persist BEFORE sending');
      const body = JSON.parse(config.data);
      assert.equal(body.commitHash, await hashPrivateBid(vault.pending.amount, vault.pending.salt));
      assert.equal(body.amount, undefined);
      return {
        config,
        status: 200,
        statusText: 'OK',
        headers: {},
        data: {
          success: true,
          data: { auctionId: 42, bidId: 10, bidderId: 1, committedAt: '2026-12-15T10:00:00' },
        },
      };
    };
    await submitPrivateCommit(1, 42, 1500, deadlines);
    assert.equal(readCommit(1, 42).active?.state, 'confirmed');
    const previous = readCommit(1, 42).active;
    apiClient.defaults.adapter = async () => {
      calls++;
      throw new Error('connection lost');
    };
    await assert.rejects(submitPrivateCommit(1, 42, 1600, deadlines));
    assert.equal(readCommit(1, 42).active?.hash, previous?.hash);
    assert.ok(readCommit(1, 42).pending);
    const before = calls;
    await assert.rejects(submitPrivateCommit(1, 42, 1700, deadlines));
    assert.equal(calls, before);
    // Separate confirmed auction: a lost reveal is never resent automatically.
    saveCommit(1, 43, { ...deadlines, active: previous });
    await assert.rejects(revealSavedCommit(1, 43, true));
    assert.equal(readCommit(1, 43).active?.state, 'revealing');
    const after = calls;
    assert.equal(await revealSavedCommit(1, 43, true), null);
    assert.equal(calls, after);
  } finally {
    apiClient.defaults.adapter = adapter;
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
test('definitive commit rejection restores earlier active salt', async () => {
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'),
    adapter = apiClient.defaults.adapter;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: memoryStorage() });
  try {
    const salt = '0123456789abcdef0123456789abcdef';
    const active = {
      amount: 1500,
      salt,
      hash: await hashPrivateBid(1500, salt),
      state: 'confirmed' as const,
    };
    saveCommit(1, 42, { active });
    apiClient.defaults.adapter = async (config) => ({
      config,
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      data: { success: false, errorCode: 'BID_CLOSED', message: '마감' },
    });
    await assert.rejects(submitPrivateCommit(1, 42, 1600, {}));
    assert.deepEqual(readCommit(1, 42), { active });
  } finally {
    apiClient.defaults.adapter = adapter;
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
