'use client';

import { BookOpen } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { defaultDashboardPath } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';

export function PublicHeader() {
  const pathname = usePathname();
  const { user, logout, isLoggingOut } = useAuth();
  const isCourses = pathname === '/courses' || pathname.startsWith('/courses/');

  return (
    <header className="sticky top-0 z-30 bg-surface border-b border-border-muted">
      <div className="max-w-7xl mx-auto px-md sm:px-lg lg:px-xl h-16 flex items-center justify-between gap-md">
        <Link
          href="/"
          className="flex items-center gap-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
        >
          <span className="w-8 h-8 rounded bg-primary text-on-primary flex items-center justify-center">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="font-headline text-headline-sm text-on-surface">Learnix</span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-lg">
          <Link
            href="/courses"
            aria-current={isCourses ? 'page' : undefined}
            className={`font-label text-label-lg transition-colors duration-state-change ${
              isCourses
                ? 'text-primary border-b-2 border-primary py-1'
                : 'text-on-surface hover:text-primary'
            }`}
          >
            Explore courses
          </Link>
        </nav>

        <div className="flex items-center gap-sm">
          {user ? (
            <>
              <Link
                href={defaultDashboardPath(user.role)}
                className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 font-label text-label-lg transition-colors duration-state-change"
              >
                Dashboard
              </Link>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => void logout()}
                className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-transparent text-primary hover:bg-sage/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary font-label text-label-lg transition-colors duration-state-change"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-transparent text-primary hover:bg-sage/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change font-label text-label-lg"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change font-label text-label-lg"
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
