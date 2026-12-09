import AuthGuard from '@/components/AuthGuard';
import MainShell from '@/components/layout/MainShell';
import StompProvider from '@/components/StompProvider';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard allow="member">
      <StompProvider>
        <MainShell>{children}</MainShell>
      </StompProvider>
    </AuthGuard>
  );
}
