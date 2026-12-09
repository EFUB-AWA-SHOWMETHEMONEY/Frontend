'use client';

import { useStore } from 'zustand';
import { plazaStore } from '@/stores/plazaStore';
import { getItemKey, getSpecies } from '@/utils/character';

// TODO: 회원 정보 API가 종족과 착용 아이템을 내려주면 그 값으로 교체
// 지금은 광장 소켓에 접속해야 myMemberId가 채워져서, 광장을 거치기 전에는 기본 종족으로 보임
export function useMyCharacter() {
  const myMemberId = useStore(plazaStore, (state) => state.myMemberId);
  const equippedItem = useStore(plazaStore, (state) =>
    state.myMemberId === null ? null : state.participants[state.myMemberId]?.equippedItem,
  );
  return { species: getSpecies(myMemberId), item: getItemKey(equippedItem) };
}
