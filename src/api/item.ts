import { financeApi as api } from './finance';
import { requireId, requireMoney } from './finance';
export interface ItemDetail {
  itemId: number;
  name: string;
  imageUrl: string | null;
  price: number;
  description: string;
  grade: string;
  isEquipped: boolean;
  forSale: boolean;
}
export async function fetchItem(id: number, signal?: AbortSignal): Promise<ItemDetail> {
  const item = await api.get<ItemDetail>(`/api/items/${requireId(id)}`, { signal });
  return {
    ...item,
    price: requireMoney(
      typeof item.price === 'string' && /^\d+$/.test(item.price) ? Number(item.price) : item.price,
    ),
  };
}
