import { BookOpen } from 'lucide-react';
import Link from 'next/link';

export function PublicFooter() {
  return (
    <footer className="bg-surface border-t border-border-muted">
      <div className="max-w-7xl mx-auto px-md sm:px-lg lg:px-xl py-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-md">
        <div className="flex items-center gap-sm">
          <span className="w-6 h-6 rounded bg-primary text-on-primary flex items-center justify-center">
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <span className="font-headline text-title-md text-on-surface">Learnix</span>
          <span className="font-body text-body-md text-muted-stone ml-sm">© 2026 Learnix</span>
        </div>
        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-lg">
          <Link
            href="/courses"
            className="font-body text-body-md text-muted-stone hover:text-on-surface transition-colors duration-state-change"
          >
            Explore courses
          </Link>
          <Link
            href="/#instructors"
            className="font-body text-body-md text-muted-stone hover:text-on-surface transition-colors duration-state-change"
          >
            Teach on Learnix
          </Link>
          <Link
            href="/login"
            className="font-body text-body-md text-muted-stone hover:text-on-surface transition-colors duration-state-change"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="font-body text-body-md text-muted-stone hover:text-on-surface transition-colors duration-state-change"
          >
            Get started
          </Link>
        </nav>
      </div>
    </footer>
  );
}
