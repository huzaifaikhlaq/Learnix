import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';

export default function ForbiddenPage() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-lg">
      <main className="max-w-md w-full bg-surface rounded-lg border border-border-muted p-xl flex flex-col gap-md text-center items-center">
        <div className="w-12 h-12 rounded-full bg-error-container text-on-error-container flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="font-headline text-headline-lg text-on-surface">Access denied</h1>
        <p className="font-body text-body-md text-muted-stone">
          Your current account role does not have permission to view this page.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-sm pt-xs">
          <Link
            href="/"
            className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg"
          >
            Return home
          </Link>
          <Link
            href="/courses"
            className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-surface border border-border-muted text-on-surface hover:bg-background font-label text-label-lg"
          >
            Explore courses
          </Link>
        </div>
      </main>
    </div>
  );
}
