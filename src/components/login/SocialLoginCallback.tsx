'use client';
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { reissue } from '@/api/auth';
import { authStore } from '@/stores/authStore';
import { setLoginNotice } from '@/utils/socialAuth';

const FAILED_MESSAGE = '카카오 로그인에 실패했어요. 다시 시도해 주세요.';

// 기존 회원은 서버가 Refresh Token 쿠키를 심고 이 페이지로 보내므로, 재발급으로 Access Token을 받음
export default function SocialLoginCallback() {
  const router = useRouter();
  const requested = useRef(false);

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;

    reissue()
      .then(({ accessToken, expiresIn }) => {
        authStore.getState().startSession(accessToken, expiresIn);
        router.replace('/');
      })
      .catch(() => {
        setLoginNotice(FAILED_MESSAGE);
        router.replace('/login');
      });
  }, [router]);

  return (
    <section className="flex w-[480px] justify-center rounded-[20px] border-3 border-b-8 border-brown-dark bg-ivory p-10">
      <p role="status" className="text-2xl text-brown-dark">
        카카오 로그인 중이에요...
      </p>
    </section>
  );
}
