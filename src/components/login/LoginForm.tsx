'use client';
import { useEffect, useState } from 'react';
import type { SubmitEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { login } from '@/api/auth';
import Button from '@/components/common/Button';
import Input from '@/components/common/Input';
import { authStore } from '@/stores/authStore';
import { clearLoginNotice, getKakaoLoginUrl, getLoginNotice } from '@/utils/socialAuth';

const LOGIN_MENUS = [
  { label: '아이디 찾기' },
  { label: '비밀번호 찾기' },
  { label: '회원가입', href: '/signup' },
] as const;

const SOCIAL_LOGIN_ERROR_MESSAGES: Record<string, string> = {
  INVALID_AUTHORIZATION_CODE: '카카오 로그인이 취소되었거나 실패했어요. 다시 시도해 주세요.',
  OAUTH_SERVER_ERROR: '카카오 서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.',
};
const SOCIAL_LOGIN_FAILED_MESSAGE = '카카오 로그인에 실패했어요. 다시 시도해 주세요.';

export default function LoginForm() {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const router = useRouter();
  const socialError = useSearchParams().get('error');
  const [errorMessage, setErrorMessage] = useState(
    () =>
      getLoginNotice() ??
      (socialError
        ? (SOCIAL_LOGIN_ERROR_MESSAGES[socialError] ?? SOCIAL_LOGIN_FAILED_MESSAGE)
        : ''),
  );

  const loginMutation = useMutation({
    mutationFn: login,
    onSuccess: ({ accessToken, expiresIn }) => {
      authStore.getState().startSession(accessToken, expiresIn);
      router.replace('/');
    },
    onError: (error) => setErrorMessage(error.message),
  });

  const canSubmit = loginId.trim() !== '' && password !== '' && !loginMutation.isPending;

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) return;
    setErrorMessage('');
    loginMutation.mutate({ loginId: loginId.trim(), password });
  };

  useEffect(clearLoginNotice, []);

  useEffect(() => {
    if (socialError) router.replace('/login');
  }, [socialError, router]);

  const handleKakaoLogin = () => window.location.assign(getKakaoLoginUrl());

  return (
    <section className="flex w-[480px] flex-col items-center gap-7 rounded-[20px] border-3 border-b-8 border-brown-dark bg-ivory p-10">
      <h1 className="w-full text-[32px] text-black">로그인</h1>

      <form onSubmit={handleSubmit} className="flex w-full flex-col items-center gap-7">
        <div className="relative flex w-full flex-col gap-3.5">
          <Input
            aria-label="아이디"
            placeholder="아이디"
            autoComplete="username"
            value={loginId}
            onChange={(e) => {
              setLoginId(e.target.value);
              setErrorMessage('');
            }}
          />
          <Input
            type="password"
            aria-label="비밀번호"
            placeholder="비밀번호"
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrorMessage('');
            }}
          />
          {errorMessage && (
            <p
              role="alert"
              className="absolute top-full left-1 mt-[5px] text-sm leading-[18px] text-red"
            >
              {errorMessage}
            </p>
          )}
        </div>

        <Button type="submit" variant="bank" size="empty" disabled={!canSubmit}>
          {loginMutation.isPending ? '로그인 중' : '로그인'}
        </Button>
      </form>

      <nav aria-label="계정 메뉴">
        <ul className="flex items-center gap-5 text-xl text-brown-light">
          {LOGIN_MENUS.map((menu, index) => (
            <li key={menu.label} className="flex items-center gap-5">
              {index > 0 && <span aria-hidden="true" className="h-2.5 w-px bg-brown-light" />}
              {'href' in menu ? (
                <Link href={menu.href} className="hover:text-brown-muted">
                  {menu.label}
                </Link>
              ) : (
                <span>{menu.label}</span>
              )}
            </li>
          ))}
        </ul>
      </nav>

      <button
        type="button"
        onClick={handleKakaoLogin}
        aria-label="카카오로 로그인"
        className="cursor-pointer rounded-full focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-brown-dark"
      >
        <Image src="/assets/ui/kakao-logo.svg" alt="" width={60} height={60} />
      </button>
    </section>
  );
}
