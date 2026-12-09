import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist } from 'zustand/middleware';

interface AuthState {
  accessToken: string | null;
  expiresAt: number | null;
  setAccessToken: (token: string, expiresIn: number) => void;
  clearAccessToken: () => void;
}

export const authStore = createStore<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      expiresAt: null,
      setAccessToken: (token, expiresIn) =>
        set({ accessToken: token, expiresAt: Date.now() + expiresIn * 1000 }),
      clearAccessToken: () => set({ accessToken: null, expiresAt: null }),
    }),
    {
      name: 'moamoa-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ accessToken, expiresAt }) => ({ accessToken, expiresAt }),
    },
  ),
);
