import { useMutation, useQueryClient } from '@tanstack/react-query';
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

export function useSaveEquipment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: saveEquipment,
    // 중간에 실패해도 일부는 바뀌었을 수 있어 항상 다시 불러옴. 다 불러온 뒤에 완료 처리
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: MY_INFO_QUERY_KEY }),
      ]),
  });
}
