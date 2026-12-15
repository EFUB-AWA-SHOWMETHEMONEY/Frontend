import { financeApi as api, checked, validMoney } from './finance';
import { requireId, requireMoney } from './finance';
import { PIXELATED_ITEM_DIR } from '@/constants/character';
export interface ShopItem {
  itemId: number;
  itemCode: string;
  category: 'HAT' | 'GLASSES' | 'ACCESSORY';
  name: string;
  imageUrl: string | null;
  grade: 'NORMAL' | 'UNIQUE' | 'LEGENDARY';
  price: number;
}
export interface ShopPurchase {
  memberId: number;
  money: number;
  inventoryId: number;
}
export const shopApi = {
  items: async (signal?: AbortSignal) => {
    const data = await api.get<{ itemList: ShopItem[]; totalCount: number }>('/api/shop/items', {
      signal,
    });
    if (!Array.isArray(data.itemList)) throw new Error('상품 목록 응답을 확인할 수 없어요.');
    data.itemList.forEach((item) => requireMoney(item.price));
    return data;
  },
  purchase: (id: number) =>
    checked(
      api.post<ShopPurchase>(`/api/shop/items/${requireId(id)}/purchase`),
      (d) =>
        validMoney(d.money) &&
        Number.isSafeInteger(d.memberId) &&
        Number.isSafeInteger(d.inventoryId),
    ),
};
export const shopItemsQuery = {
  queryKey: ['shop', 'items'],
  queryFn: ({ signal }: { signal?: AbortSignal }) => shopApi.items(signal),
  staleTime: 30000,
};
// 경매 응답에는 itemCode가 없어 상점 목록으로 찾아 로컬 에셋을 쓴다.
export function catalogItemImage(
  imageUrl: string | null | undefined,
  catalog: ShopItem[] | undefined,
  match: { itemId?: number; name?: string },
) {
  if (imageUrl) return imageUrl;
  const item = catalog?.find((i) =>
    match.itemId !== undefined ? i.itemId === match.itemId : i.name === match.name,
  );
  return item ? `${PIXELATED_ITEM_DIR}/${item.itemCode}.svg` : '/assets/ui/coin.svg';
}
