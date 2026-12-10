import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toggleEquip } from '@/api/inventory';
import { INVENTORY_QUERY_KEY } from '@/hooks/useInventory';
import { MY_INFO_QUERY_KEY } from '@/hooks/useMyInfo';

export interface EquipmentChange {
  unequipIds: number[];
  equipId: number | null;
}

async function saveEquipment({ unequipIds, equipId }: EquipmentChange) {
  for (const inventoryId of unequipIds) await toggleEquip(inventoryId);
  if (equipId !== null) await toggleEquip(equipId);
}

async function refetchEquipment(queryClient: QueryClient) {
  try {
    await Promise.all([
      queryClient.invalidateQueries(
        { queryKey: INVENTORY_QUERY_KEY, exact: true },
        { throwOnError: true },
      ),
      queryClient.invalidateQueries({ queryKey: MY_INFO_QUERY_KEY }, { throwOnError: true }),
      queryClient.invalidateQueries({ queryKey: [...INVENTORY_QUERY_KEY, 'search'] }),
    ]);
    return true;
  } catch {
    return false;
  }
}

export function useSaveEquipment() {
  const queryClient = useQueryClient();
  // 저장 후 다시 불러오기에 실패하면 캐시가 서버와 달라, 토글을 다시 보내면 반대로 바뀔 수 있음
  const [syncFailed, setSyncFailed] = useState(false);

  const sync = async () => {
    const synced = await refetchEquipment(queryClient);
    setSyncFailed(!synced);
    return synced;
  };

  const save = useMutation({
    mutationFn: async (change: EquipmentChange) => {
      try {
        await saveEquipment(change);
      } catch (error) {
        // 중간에 실패해도 일부는 바뀌었을 수 있어 다시 불러옴
        await sync();
        throw error;
      }
      return { synced: await sync() };
    },
  });

  const retrySync = useMutation({ mutationFn: sync });

  return { save, retrySync, syncFailed };
}
