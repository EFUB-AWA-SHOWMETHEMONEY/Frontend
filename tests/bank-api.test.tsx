import assert from 'node:assert/strict';
import test from 'node:test';
import { depositInterest, activeSavings, bankProductView } from '../src/utils/bankApi';
import { apiClient } from '../src/api/client';
import { bankApi, type BankAccount } from '../src/api/bank';
test('bank interest is whole-term percent, floors exactly, not annualized', () => {
  assert.equal(depositInterest(1000, 3.4), 34);
  assert.equal(depositInterest(101, 3.4), 3);
  assert.equal(depositInterest(10000, 3.6), 360);
  assert.throws(() => depositInterest(100, -1));
});
test('savings include server ACTIVE accounts even past maturity', () => {
  const account = {
    bankAccountId: 1,
    bankProductId: 1,
    bankProductName: '예금',
    startMoney: 1000,
    expectedInterest: 34,
    endDate: '2020-01-01T00:00:00',
    status: 'ACTIVE',
  } satisfies BankAccount;
  assert.equal(
    activeSavings([account, { ...account, bankAccountId: 2, status: 'COMPLETED' }]),
    1000,
  );
  const view = bankProductView({
    bankProductId: 1,
    productName: '예금',
    description: '설명',
    interestRate: 3.4,
    durationDays: 7,
    minDeposit: 100,
    maxDeposit: 1000,
  });
  assert.equal(view.serverTerms?.durationDays, 7);
  assert.equal(view.annualRate, null);
  assert.equal(view.termMonths, null);
});
test('bank subscription submits only deposit, no invented duration', async () => {
  const adapter = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async (config) => {
    assert.equal(config.url, '/api/banks/products/1/subscribe');
    assert.deepEqual(JSON.parse(config.data), { deposit: 1000 });
    return {
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: {
        success: true,
        data: {
          bankAccountId: 1,
          bankProductId: 1,
          bankProductName: '예금',
          startMoney: 1000,
          expectedInterest: 34,
          endDate: '2026-12-22T00:00:00',
          status: 'ACTIVE',
          memberId: 1,
          money: 500,
        },
      },
    };
  };
  try {
    await bankApi.subscribe(1, 1000);
  } finally {
    apiClient.defaults.adapter = adapter;
  }
});
