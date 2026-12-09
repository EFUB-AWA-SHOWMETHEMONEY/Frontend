import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist } from 'zustand/middleware';

interface AuthState {
  accessToken: string | null;
  expiresAt: number | null;
  plazaWelcomed: boolean;
  setAccessToken: (token: string, expiresIn: number) => void;
  startSession: (token: string, expiresIn: number) => void;
  clearAccessToken: () => void;
  markPlazaWelcomed: () => void;
}

export const authStore = createStore<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      expiresAt: null,
      plazaWelcomed: false,
      setAccessToken: (token, expiresIn) =>
        set({ accessToken: token, expiresAt: Date.now() + expiresIn * 1000 }),
      startSession: (token, expiresIn) =>
        set({
          accessToken: token,
          expiresAt: Date.now() + expiresIn * 1000,
          plazaWelcomed: false,
        }),
      clearAccessToken: () => set({ accessToken: null, expiresAt: null, plazaWelcomed: false }),
      markPlazaWelcomed: () => set({ plazaWelcomed: true }),
    }),
    {
      name: 'moamoa-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ accessToken, expiresAt, plazaWelcomed }) => ({
        accessToken,
        expiresAt,
        plazaWelcomed,
      }),
    },
  ),
);
