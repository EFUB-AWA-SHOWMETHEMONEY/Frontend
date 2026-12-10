import { useQuery } from '@tanstack/react-query';
import { fetchInventory } from '@/api/inventory';

export const INVENTORY_QUERY_KEY = ['inventory'] as const;

export function useInventory() {
  return useQuery({
    queryKey: INVENTORY_QUERY_KEY,
    queryFn: ({ signal }) => fetchInventory(signal),
  });
}
