import { BookOpen } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col justify-between p-md sm:p-lg bg-background text-on-background">
      <header className="max-w-md w-full mx-auto pt-md">
        <Link
          href="/"
          className="inline-flex items-center gap-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
        >
          <span className="w-8 h-8 rounded bg-primary text-on-primary flex items-center justify-center">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="font-headline text-headline-sm text-on-background">Learnix</span>
        </Link>
      </header>

      <main className="max-w-md w-full mx-auto my-xl">{children}</main>

      <footer className="max-w-md w-full mx-auto pb-md text-center">
        <span className="font-body text-label-sm text-muted-stone">© 2026 Learnix</span>
      </footer>
    </div>
  );
}
