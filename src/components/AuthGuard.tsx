'use client';
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { authStore } from '@/stores/authStore';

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
    router.replace(allow === 'member' ? '/login' : '/');
  }, [allow, allowed, isLoggedIn, router]);

  return allowed ? children : null;
}
