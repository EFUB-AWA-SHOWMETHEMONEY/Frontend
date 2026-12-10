import { api } from '@/api/client';
import type { InventoryResponse } from '@/types/inventory';

export function fetchInventory(signal?: AbortSignal): Promise<InventoryResponse> {
  return api.get<InventoryResponse>('/api/inventory', { signal });
}
