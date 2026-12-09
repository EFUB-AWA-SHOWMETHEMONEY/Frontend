'use client';

import { useStore } from 'zustand';
import { myCharacterStore } from '@/stores/myCharacterStore';
import { getItemKey, getSpecies } from '@/utils/character';

// TODO: 회원 정보 API가 종족과 착용 아이템을 내려주면 그 값으로 교체
// 지금은 광장에서 확인한 값을 쓰므로, 광장을 처음 방문하기 전에는 기본 종족으로 보임
export function useMyCharacter() {
  const memberId = useStore(myCharacterStore, (state) => state.memberId);
  const equippedItem = useStore(myCharacterStore, (state) => state.equippedItem);
  return { species: getSpecies(memberId), item: getItemKey(equippedItem) };
}
