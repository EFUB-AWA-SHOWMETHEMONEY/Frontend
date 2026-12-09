'use client';

import { useStore } from 'zustand';
import { plazaStore } from '@/stores/plazaStore';
import { getItemKey, getSpecies } from '@/utils/character';

// TODO: 회원 정보 API가 종족과 착용 아이템을 내려주면 그 값으로 교체
export function useMyCharacter() {
  const myMemberId = useStore(plazaStore, (state) => state.myMemberId);
  const equippedItem = useStore(plazaStore, (state) =>
    state.myMemberId === null ? null : state.participants[state.myMemberId]?.equippedItem,
  );
  return { species: getSpecies(myMemberId), item: getItemKey(equippedItem) };
}
