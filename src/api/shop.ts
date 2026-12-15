import { api } from './client';
import { requireId, requireMoney } from './finance';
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
  purchase: (id: number) => api.post<ShopPurchase>(`/api/shop/items/${requireId(id)}/purchase`),
};
