import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist } from 'zustand/middleware';

interface AuthState {
  accessToken: string | null;
  expiresAt: number | null;
  plazaWelcomed: boolean;
  attendedOn: string | null;
  setAccessToken: (token: string, expiresIn: number) => void;
  startSession: (token: string, expiresIn: number) => void;
  clearAccessToken: () => void;
  markPlazaWelcomed: () => void;
  markAttended: (date: string) => void;
}

export const authStore = createStore<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      expiresAt: null,
      plazaWelcomed: false,
      attendedOn: null,
      setAccessToken: (token, expiresIn) =>
        set({ accessToken: token, expiresAt: Date.now() + expiresIn * 1000 }),
      startSession: (token, expiresIn) =>
        set({
          accessToken: token,
          expiresAt: Date.now() + expiresIn * 1000,
          plazaWelcomed: false,
          attendedOn: null,
        }),
      clearAccessToken: () =>
        set({ accessToken: null, expiresAt: null, plazaWelcomed: false, attendedOn: null }),
      markPlazaWelcomed: () => set({ plazaWelcomed: true }),
      markAttended: (date) => set({ attendedOn: date }),
    }),
    {
      name: 'moamoa-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ accessToken, expiresAt, plazaWelcomed, attendedOn }) => ({
        accessToken,
        expiresAt,
        plazaWelcomed,
        attendedOn,
      }),
    },
  ),
);
