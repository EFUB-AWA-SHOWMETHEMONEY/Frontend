'use client';
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { authStore } from '@/stores/authStore';
import { login } from '@/api/auth';
import { API_URL } from '@/api/client';
import { financeMock } from '@/api/finance';
import { DEV_MOCK_LOGIN } from '@/constants/member';

// 개발 전용: 명시적 Mock 모드 + 로컬 목업 서버일 때만 테스트 회원으로 로그인. production에서는 financeMock이 항상 false.
const devMockLogin = financeMock && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(API_URL);

const subscribe = (onChange: () => void) => authStore.subscribe(onChange);
const getToken = () => authStore.getState().accessToken;
const getServerToken = () => undefined;

interface AuthGuardProps {
  allow: 'member' | 'guest';
  children: ReactNode;
}

export default function AuthGuard({ allow, children }: AuthGuardProps) {
  const router = useRouter();
  const token = useSyncExternalStore(subscribe, getToken, getServerToken);
  const isLoggedIn = token === undefined ? undefined : token !== null;
  const allowed = allow === 'member' ? isLoggedIn === true : isLoggedIn === false;

  useEffect(() => {
    if (isLoggedIn === undefined || allowed) return;
    if (allow === 'member' && devMockLogin && DEV_MOCK_LOGIN) {
      let cancelled = false;
      login(DEV_MOCK_LOGIN)
        .then(({ accessToken, expiresIn }) =>
          authStore.getState().startSession(accessToken, expiresIn),
        )
        .catch(() => {
          if (!cancelled) router.replace('/login');
        });
      return () => {
        cancelled = true;
      };
    }
    router.replace(allow === 'member' ? '/login' : '/');
  }, [allow, allowed, isLoggedIn, router]);

  return allowed ? children : null;
}
