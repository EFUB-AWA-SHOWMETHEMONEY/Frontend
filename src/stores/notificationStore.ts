import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createMockNotifications } from '@/constants/notification';
import type { MoaNotification } from '@/types/notification';

interface NotificationState {
  notifications: MoaNotification[];
  enabled: boolean;
  markRead: (id: string) => void;
  remove: (id: string) => void;
  setEnabled: (enabled: boolean) => void;
  reset: () => void;
}

export const notificationStore = createStore<NotificationState>()(
  persist(
    (set) => ({
      notifications: createMockNotifications(),
      enabled: false,
      markRead: (id) =>
        set((state) => ({
          notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),
      remove: (id) =>
        set((state) => ({ notifications: state.notifications.filter((n) => n.id !== id) })),
      setEnabled: (enabled) => set({ enabled }),
      reset: () => set({ notifications: createMockNotifications(), enabled: false }),
    }),
    {
      name: 'moamoa-notification-mock-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ notifications, enabled }) => ({ notifications, enabled }),
    },
  ),
);
