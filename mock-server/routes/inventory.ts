import { CHARACTER_ITEMS, ITEM_KEY_BY_ID } from '../../src/constants/character';
import type { InventoryItem, InventoryResponse } from '../../src/types/inventory';
import type { Route } from '../http';
import { inventories, participants } from '../store';

// 목업: 처음 조회할 때 기본 아이템을 지급. 99는 스프라이트가 없는 아이템 테스트용
const DEFAULT_ITEMS = [
  { itemId: 1, grade: 'NORMAL' },
  { itemId: 3, grade: 'UNIQUE' },
  { itemId: 5, grade: 'NORMAL' },
  { itemId: 99, grade: 'NORMAL' },
] as const;

let nextInventoryId = 1;

function getInventory(memberId: number) {
  let list = inventories.get(memberId);
  if (!list) {
    list = DEFAULT_ITEMS.map(({ itemId, grade }) => {
      const key = ITEM_KEY_BY_ID[itemId];
      return {
        inventoryId: nextInventoryId++,
        itemId,
        name: key ? CHARACTER_ITEMS[key].name : '수수께끼 상자',
        imageUrl: key ? `/assets/items/1x/${key}.png` : null,
        grade,
      };
    });
    inventories.set(memberId, list);
  }
  const equippedItemId = participants.get(memberId)?.equippedItem?.itemId;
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
];
