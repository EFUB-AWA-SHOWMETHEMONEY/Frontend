import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist } from 'zustand/middleware';

// TODO: 알림 설정 조회 API가 생기면 서버 값으로 초기화. 지금은 계정별로 마지막으로 바꾼 값을 기억해 둠
interface NotificationState {
  enabledByMember: Record<number, boolean>;
  setEnabled: (memberId: number, enabled: boolean) => void;
}

export const notificationStore = createStore<NotificationState>()(
  persist(
    (set) => ({
      enabledByMember: {},
      setEnabled: (memberId, enabled) =>
        set((state) => ({ enabledByMember: { ...state.enabledByMember, [memberId]: enabled } })),
    }),
    {
      name: 'moamoa-notification-setting-v2',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ enabledByMember }) => ({ enabledByMember }),
    },
  ),
);
