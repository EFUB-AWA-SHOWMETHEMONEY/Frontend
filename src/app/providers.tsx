'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ApiError, setSessionExpiredHandler } from '@/api/client';
import { setLoginNotice } from '@/utils/socialAuth';

const MAX_RETRY = 3;

function shouldRetry(failureCount: number, error: Error) {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
  return failureCount < MAX_RETRY;
}

export default function Providers({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: shouldRetry } } }),
  );

  useEffect(() => {
    setSessionExpiredHandler((message = '로그인이 만료되었어요. 다시 로그인해 주세요.') => {
      queryClient.clear();
      setLoginNotice(message);
      router.replace('/login');
    });
  }, [router, queryClient]);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
