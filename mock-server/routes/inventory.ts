import { CHARACTER_ITEMS, type CharacterItemKey } from '../../src/constants/character';
import type { InventoryItem, InventoryResponse } from '../../src/types/inventory';
import type { Route } from '../http';
import { broadcastPlaza } from '../socket/clients';
import { equippedItems, inventories, participants } from '../store';
import { isInt } from '../utils';

// 목업: 처음 조회할 때 기본 아이템을 지급. mystery-box는 스프라이트가 없는 아이템 테스트용
const DEFAULT_ITEMS: { itemId: number; itemCode: string; grade: 'NORMAL' | 'UNIQUE' }[] = [
  { itemId: 1, itemCode: 'hat-straw', grade: 'NORMAL' },
  { itemId: 3, itemCode: 'glasses-round', grade: 'UNIQUE' },
  { itemId: 5, itemCode: 'ribbon-bow', grade: 'NORMAL' },
  { itemId: 99, itemCode: 'mystery-box', grade: 'NORMAL' },
];

let nextInventoryId = 1;

function getInventory(memberId: number) {
  let list = inventories.get(memberId);
  if (!list) {
    list = DEFAULT_ITEMS.map(({ itemId, itemCode, grade }) => {
      const hasSprite = Object.hasOwn(CHARACTER_ITEMS, itemCode);
      return {
        inventoryId: nextInventoryId++,
        itemId,
        itemCode,
        name: hasSprite ? CHARACTER_ITEMS[itemCode as CharacterItemKey].name : '수수께끼 상자',
        imageUrl: hasSprite ? `/assets/items/1x/${itemCode}.png` : null,
        grade,
      };
    });
    inventories.set(memberId, list);
  }
  const equippedItemId = equippedItems.get(memberId)?.itemId;
  return list.map((item): InventoryItem => ({
    ...item,
    isEquipped: item.itemId === equippedItemId,
  }));
}

export const inventoryRoutes: Route[] = [
  {
    method: 'GET',
    path: '/api/inventory',
    handle: (ctx) => {
      const me = ctx.authMember();
      if (!me) return;
      const inventoryList = getInventory(me.memberId);
      ctx.ok(
        { inventoryList, totalCount: inventoryList.length } satisfies InventoryResponse,
        '인벤토리 조회 요청이 성공했습니다.',
      );
    },
  },
  {
    method: 'GET',
    path: '/api/inventory/search',
    handle: (ctx) => {
      const me = ctx.authMember();
      if (!me) return;
      const keyword = ctx.searchParams.get('keyword')?.trim() ?? '';
      if (keyword === '') return ctx.badRequest('검색어가 필요합니다.');
      const inventoryList = getInventory(me.memberId).filter((item) => item.name.includes(keyword));
      ctx.ok(
        { inventoryList, totalCount: inventoryList.length } satisfies InventoryResponse,
        '아이템 검색 요청이 성공했습니다.',
      );
    },
  },
  {
    method: 'PATCH',
    path: '/api/inventory/:inventoryId',
    handle: (ctx) => {
      const me = ctx.authMember();
      if (!me) return;
      const inventoryId = Number(ctx.params.inventoryId);
      if (!isInt(inventoryId) || inventoryId < 1) return ctx.badRequest();
      ctx.readJson<{ isEquipped: boolean }>(({ isEquipped }) => {
        if (typeof isEquipped !== 'boolean') return ctx.badRequest('isEquipped 값이 필요합니다.');
        const item = getInventory(me.memberId).find((entry) => entry.inventoryId === inventoryId);
        if (!item) {
          return ctx.fail(404, 'INVENTORY_NOT_FOUND', '인벤토리에 존재하지 않는 아이템입니다.');
        }
        // 목업: 다른 아이템을 착용하면 기존 아이템은 해제. 이미 원하는 상태면 그대로 둠
        if (item.isEquipped !== isEquipped) {
          const equippedItem = isEquipped
            ? { itemId: item.itemId, itemCode: item.itemCode, itemImageUrl: item.imageUrl ?? '' }
            : null;
          if (equippedItem) equippedItems.set(me.memberId, equippedItem);
          else equippedItems.delete(me.memberId);

          const participant = participants.get(me.memberId);
          if (participant) {
            participant.equippedItem = equippedItem;
            broadcastPlaza({
              type: 'equipment_update',
              memberId: me.memberId,
              equippedItem,
              ts: Date.now(),
            });
          }
        }
        ctx.ok(
          { ...item, isEquipped } satisfies InventoryItem,
          '아이템 장착/장착 해제 요청이 성공했습니다.',
        );
      });
    },
  },
];
