'use client';

import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { refreshSessionSingleFlight } from '@/lib/api/client';
import { useAuth } from '@/providers/auth-provider';

export function AuthRecoveryBoundary({ mode }: { mode: 'expired' | 'unauthenticated' }) {
  const router = useRouter();
  const pathname = usePathname();
  const { setUser } = useAuth();
  const [status, setStatus] = useState<'recovering' | 'failed'>('recovering');

  useEffect(() => {
    let active = true;
    const recover = async () => {
      const user = await refreshSessionSingleFlight();
      if (!active) return;
      if (user) {
        setUser(user);
        router.refresh();
      } else {
        setStatus('failed');
        const nextUrl = pathname ? `?next=${encodeURIComponent(pathname)}` : '';
        router.replace(`/login${nextUrl}`);
      }
    };
    void recover();
    return () => {
      active = false;
    };
  }, [mode, pathname, router, setUser]);

  if (status === 'recovering') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-lg">
        <div className="bg-surface rounded-lg border border-border-muted p-xl max-w-md w-full flex flex-col items-center gap-md text-center">
          <Loader2 className="w-6 h-6 text-primary animate-spin" aria-hidden="true" />
          <h1 className="font-headline text-headline-sm text-on-surface">
            Restoring your session
          </h1>
          <p className="font-body text-body-md text-muted-stone">
            Verifying your credentials with the Learnix Identity service.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-lg">
      <div className="bg-surface rounded-lg border border-border-muted p-xl max-w-md w-full flex flex-col gap-md text-center">
        <h1 className="font-headline text-headline-sm text-on-surface">Session expired</h1>
        <p className="font-body text-body-md text-muted-stone">
          Please sign in again to continue to this workspace.
        </p>
        <Link
          href={`/login${pathname ? `?next=${encodeURIComponent(pathname)}` : ''}`}
          className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}
