import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist } from 'zustand/middleware';

// TODO: 알림 설정 조회 API가 생기면 서버 값으로 초기화. 지금은 마지막으로 바꾼 값을 기억해 둠
interface NotificationState {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
  reset: () => void;
}

export const notificationStore = createStore<NotificationState>()(
  persist(
    (set) => ({
      enabled: true,
      setEnabled: (enabled) => set({ enabled }),
      reset: () => set({ enabled: true }),
    }),
    {
      name: 'moamoa-notification-setting-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ enabled }) => ({ enabled }),
    },
  ),
);
