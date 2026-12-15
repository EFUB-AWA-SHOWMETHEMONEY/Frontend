import AuthGuard from '@/components/AuthGuard';
import SignupForm from '@/components/signup/SignupForm';

export default function SignupPage() {
  return (
    <AuthGuard allow="guest">
      <SignupForm type="local" />
    </AuthGuard>
  );
}
