import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchInventory, searchInventory } from '@/api/inventory';

export const INVENTORY_QUERY_KEY = ['inventory'] as const;

export function useInventory() {
  return useQuery({
    queryKey: INVENTORY_QUERY_KEY,
    queryFn: ({ signal }) => fetchInventory(signal),
  });
}

// 검색어가 비어 있으면 요청하지 않음 (서버에서 검색어 필수)
export function useInventorySearch(keyword: string) {
  return useQuery({
    queryKey: [...INVENTORY_QUERY_KEY, 'search', keyword],
    queryFn: ({ signal }) => searchInventory(keyword, signal),
    enabled: keyword !== '',
    placeholderData: keepPreviousData,
  });
}
