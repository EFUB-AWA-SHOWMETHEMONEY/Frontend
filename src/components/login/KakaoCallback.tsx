'use client';
import { useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { socialLogin } from '@/api/auth';
import { authStore } from '@/stores/authStore';
import { consumeOAuthState, setLoginNotice, setRegisterToken } from '@/utils/socialAuth';

const FAILED_MESSAGE = '카카오 로그인에 실패했어요. 다시 시도해 주세요.';

export default function KakaoCallback() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // 인가코드는 한 번만 쓸 수 있어서 StrictMode의 effect 재실행에도 한 번만 요청
  const requested = useRef(false);

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;

    const code = searchParams.get('code');
    const error = searchParams.get('error');
    const isValidState = consumeOAuthState(searchParams.get('state'));

    const failTo = (message?: string) => {
      if (message) setLoginNotice(message);
      router.replace('/login');
    };

    // 카카오 동의 화면에서 취소한 경우
    if (error === 'access_denied') return failTo();
    if (error || !code || !isValidState) return failTo(FAILED_MESSAGE);

    socialLogin({ provider: 'KAKAO', authorizationCode: code })
      .then((result) => {
        if (result.isNewUser) {
          setRegisterToken(result.registerToken);
          router.replace('/signup/social');
          return;
        }
        authStore.getState().setAccessToken(result.accessToken, result.expiresIn);
        router.replace('/');
      })
      .catch((e: unknown) => failTo(e instanceof Error ? e.message : FAILED_MESSAGE));
  }, [router, searchParams]);

  return (
    <section className="flex w-[480px] justify-center rounded-[20px] border-3 border-b-8 border-brown-dark bg-ivory p-10">
      <p role="status" className="text-2xl text-brown-dark">
        카카오 로그인 중이에요...
      </p>
    </section>
  );
}
