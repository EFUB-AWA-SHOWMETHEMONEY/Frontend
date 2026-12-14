import { Suspense } from 'react';
import AuthGuard from '@/components/AuthGuard';
import LoginForm from '@/components/login/LoginForm';

export default function LoginPage() {
  return (
    <AuthGuard allow="guest">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthGuard>
  );
}
