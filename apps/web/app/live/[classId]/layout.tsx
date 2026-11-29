import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { AuthRecoveryBoundary } from '@/components/shared/auth-recovery-boundary';
import { getServerSession } from '@/lib/server/gateway';

export default async function LiveClassLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession();
  if (session.status === 'expired') {
    return <AuthRecoveryBoundary mode="expired" />;
  }
  if (session.status !== 'authenticated') {
    redirect('/login');
  }
  return <>{children}</>;
}
