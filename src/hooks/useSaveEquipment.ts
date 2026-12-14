import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { updateEquip } from '@/api/inventory';
import { INVENTORY_QUERY_KEY } from '@/hooks/useInventory';
import { MY_INFO_QUERY_KEY } from '@/hooks/useMyInfo';

// 새 아이템을 장착하면 서버가 기존 아이템을 같은 트랜잭션에서 해제
export interface EquipmentChange {
  inventoryId: number;
  isEquipped: boolean;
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
  // 저장 후 다시 불러오기에 실패하면 화면의 착용 상태가 서버와 다를 수 있음
  const [syncFailed, setSyncFailed] = useState(false);

  const sync = async () => {
    const synced = await refetchEquipment(queryClient);
    setSyncFailed(!synced);
    return synced;
  };

  const save = useMutation({
    mutationFn: async (change: EquipmentChange | null) => {
      try {
        if (change) await updateEquip(change.inventoryId, change.isEquipped);
      } catch (error) {
        // 응답만 실패하고 서버에는 저장됐을 수 있어 다시 불러옴
        await sync();
        throw error;
      }
      return { synced: await sync() };
    },
  });

  const retrySync = useMutation({ mutationFn: sync });

  return { save, retrySync, syncFailed };
}
