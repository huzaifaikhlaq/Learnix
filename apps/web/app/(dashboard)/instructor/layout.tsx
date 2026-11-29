import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { AuthRecoveryBoundary } from '@/components/shared/auth-recovery-boundary';
import { getServerSession } from '@/lib/server/gateway';

export default async function InstructorLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession();
  if (session.status === 'expired') {
    return <AuthRecoveryBoundary mode="expired" />;
  }
  if (session.status !== 'authenticated') {
    redirect('/login?next=/instructor');
  }
  if (session.user.role !== 'INSTRUCTOR' && session.user.role !== 'ADMIN') {
    redirect('/forbidden');
  }
  return <>{children}</>;
}
