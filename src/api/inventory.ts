import { api } from '@/api/client';
import type { InventoryItem, InventoryResponse } from '@/types/inventory';

export function fetchInventory(signal?: AbortSignal): Promise<InventoryResponse> {
  return api.get<InventoryResponse>('/api/inventory', { signal });
}

export function searchInventory(keyword: string, signal?: AbortSignal): Promise<InventoryResponse> {
  return api.get<InventoryResponse>('/api/inventory/search', { params: { keyword }, signal });
}

export function updateEquip(inventoryId: number, isEquipped: boolean): Promise<InventoryItem> {
  return api.patch<InventoryItem>(`/api/inventory/${inventoryId}`, { isEquipped });
}
