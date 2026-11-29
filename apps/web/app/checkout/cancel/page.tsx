import { XCircle } from 'lucide-react';
import Link from 'next/link';

export default function CheckoutCancelPage() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-md sm:p-lg">
      <main className="max-w-lg w-full bg-surface rounded-lg border border-border-muted p-xl flex flex-col gap-lg">
        <div className="w-12 h-12 rounded-full bg-surface-subtle text-muted-stone flex items-center justify-center">
          <XCircle className="w-6 h-6" aria-hidden="true" />
        </div>

        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Checkout cancelled</h1>
          <p className="font-body text-body-md text-muted-stone">
            No payment was completed and you have not been charged. You can return to the course
            catalog at any time.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-sm">
          <Link
            href="/courses"
            className="w-full sm:w-auto flex-1 inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg"
          >
            Browse courses
          </Link>
          <Link
            href="/student"
            className="w-full sm:w-auto inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-surface border border-border-muted text-on-surface hover:bg-background font-label text-label-lg"
          >
            Go to dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}
