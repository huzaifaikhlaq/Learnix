import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/shared/states';
import { LoginForm } from '@/features/auth/login-form';

export default function LoginPage() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={2} />}>
      <LoginForm />
    </Suspense>
  );
}
