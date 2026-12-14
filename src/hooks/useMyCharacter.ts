'use client';

import { useMyInfo } from '@/hooks/useMyInfo';
import { getItemKey, getSpecies } from '@/utils/character';

// TODO: 회원 정보 API가 종족을 내려주면 그 값으로 교체
export function useMyCharacter() {
  const { data } = useMyInfo();
  const item = data?.equippedItemList.map(getItemKey).find((key) => key !== null) ?? null;
  return { species: getSpecies(data?.memberId ?? null), item };
}
