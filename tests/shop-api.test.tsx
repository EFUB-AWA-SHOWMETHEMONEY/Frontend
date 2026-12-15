import assert from 'node:assert/strict';
import test from 'node:test';
import { apiClient } from '../src/api/client';
import { shopApi } from '../src/api/shop';
import { fetchItem } from '../src/api/item';
test('shop purchase sends no fabricated price or inventory quantity', async () => {
  const old = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async (config) => {
    assert.equal(config.url, '/api/shop/items/3/purchase');
    assert.equal(config.data, undefined);
    return {
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: { success: true, data: { memberId: 1, money: 500, inventoryId: 9 } },
    };
  };
  try {
    const result = await shopApi.purchase(3);
    assert.equal(result.money, 500);
  } finally {
    apiClient.defaults.adapter = old;
  }
});
test('failed purchase rejects and is not retried', async () => {
  const old = apiClient.defaults.adapter;
  let calls = 0;
  apiClient.defaults.adapter = async (config) => {
    calls++;
    return {
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: { success: false, errorCode: 'INSUFFICIENT_BALANCE', message: '잔액이 부족합니다.' },
    };
  };
  try {
    await assert.rejects(shopApi.purchase(3), /잔액/);
    assert.equal(calls, 1);
  } finally {
    apiClient.defaults.adapter = old;
  }
});
test('item detail normalizes documented string price, rejects unsafe amount', async () => {
  const old = apiClient.defaults.adapter;
  let price = '500';
  apiClient.defaults.adapter = async (config) => ({
    config,
    status: 200,
    statusText: 'OK',
    headers: {},
    data: { success: true, data: { itemId: 1, price } },
  });
  try {
    assert.equal((await fetchItem(1)).price, 500);
    price = '';
    await assert.rejects(fetchItem(1));
    price = '9007199254740993';
    await assert.rejects(fetchItem(1));
  } finally {
    apiClient.defaults.adapter = old;
  }
});
