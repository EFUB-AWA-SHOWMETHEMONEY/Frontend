import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist } from 'zustand/middleware';

interface NotificationState {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
  reset: () => void;
}

export const notificationStore = createStore<NotificationState>()(
  persist(
    (set) => ({
      enabled: false,
      setEnabled: (enabled) => set({ enabled }),
      reset: () => set({ enabled: false }),
    }),
    {
      name: 'moamoa-notification-mock-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ enabled }) => ({ enabled }),
    },
  ),
);
