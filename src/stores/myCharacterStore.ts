import { createStore } from 'zustand/vanilla';
import type { EquippedItem } from '@/types/socket';

interface MyCharacterState {
  memberId: number | null;
  equippedItem: EquippedItem | null;
  save: (memberId: number, equippedItem: EquippedItem | null) => void;
  reset: () => void;
}

export const myCharacterStore = createStore<MyCharacterState>()((set, get) => ({
  memberId: null,
  equippedItem: null,
  save: (memberId, equippedItem) => {
    const current = get();
    if (current.memberId === memberId && current.equippedItem?.itemId === equippedItem?.itemId) {
      return;
    }
    set({ memberId, equippedItem });
  },
  reset: () => set({ memberId: null, equippedItem: null }),
}));
