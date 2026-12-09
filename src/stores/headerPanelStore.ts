import { createStore } from 'zustand/vanilla';

export const headerPanelStore = createStore<{ isOpen: boolean }>()(() => ({ isOpen: false }));
