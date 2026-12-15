'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// 없는 주소는 홈으로 보내고, 로그인 전이면 AuthGuard가 로그인 화면으로 보냄
export default function NotFound() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/');
  }, [router]);

  return null;
}
