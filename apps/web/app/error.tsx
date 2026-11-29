'use client';

import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-lg">
      <main className="max-w-md w-full bg-surface rounded-lg border border-border-muted p-xl flex flex-col gap-md text-center items-center">
        <div className="w-12 h-12 rounded-full bg-error-container text-on-error-container flex items-center justify-center">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="font-headline text-headline-lg text-on-surface">Something went wrong</h1>
        <p className="font-body text-body-md text-muted-stone">
          An unexpected application error occurred while rendering this view.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-sm pt-xs">
          <Button onClick={reset}>Try again</Button>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-surface border border-border-muted text-on-surface hover:bg-background font-label text-label-lg"
          >
            Return home
          </Link>
        </div>
      </main>
    </div>
  );
}
