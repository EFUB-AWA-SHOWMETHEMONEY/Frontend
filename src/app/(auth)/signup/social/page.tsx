import AuthGuard from '@/components/AuthGuard';
import SignupForm from '@/components/signup/SignupForm';

export default function SocialSignupPage() {
  return (
    <AuthGuard allow="guest">
      <SignupForm type="social" />
    </AuthGuard>
  );
}
