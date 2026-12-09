import { Suspense } from 'react';
import KakaoCallback from '@/components/login/KakaoCallback';

export default function KakaoCallbackPage() {
  return (
    <Suspense>
      <KakaoCallback />
    </Suspense>
  );
}
