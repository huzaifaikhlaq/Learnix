'use client';

import {
  Award,
  BookOpen,
  Compass,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Receipt,
  Users,
  Video,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { getInitials } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type { User } from '@/types/api';

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
};

const studentNav: NavItem[] = [
  { href: '/student', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/courses', label: 'Explore courses', icon: Compass },
  { href: '/student/courses', label: 'My learning', icon: BookOpen },
  { href: '/student/certificates', label: 'Certificates', icon: Award },
  { href: '/student/orders', label: 'Payment history', icon: Receipt },
];

const instructorNav: NavItem[] = [
  { href: '/instructor', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/instructor/courses', label: 'My courses', icon: Library },
  { href: '/instructor/classes', label: 'Live classes', icon: Video },
  { href: '/instructor/earnings', label: 'Earnings', icon: Wallet },
];

const adminNav: NavItem[] = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/courses', label: 'Courses', icon: Library },
  { href: '/admin/orders', label: 'Orders', icon: Receipt },
];

function navForRole(role: User['role']): { items: NavItem[]; homeHref: string; navLabel: string; subtitle: string } {
  switch (role) {
    case 'ADMIN':
      return {
        items: adminNav,
        homeHref: '/admin',
        navLabel: 'Administrator navigation',
        subtitle: 'Administrator',
      };
    case 'INSTRUCTOR':
      return {
        items: instructorNav,
        homeHref: '/instructor',
        navLabel: 'Instructor navigation',
        subtitle: 'Instructor',
      };
    case 'STUDENT':
    default:
      return {
        items: studentNav,
        homeHref: '/student',
        navLabel: 'Student navigation',
        subtitle: 'Account settings',
      };
  }
}

export function DashboardShell({
  user,
  title,
  headerAction,
  children,
}: {
  user: User;
  title: string;
  headerAction?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { logout, isLoggingOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const { items, homeHref, navLabel, subtitle } = navForRole(user.role);

  const isActive = (item: NavItem) => {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const sidebarBody = (
    <>
      <div className="p-md flex flex-col gap-lg">
        <Link
          href={homeHref}
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-sm px-sm py-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
        >
          <span className="w-8 h-8 rounded bg-primary text-on-primary flex items-center justify-center">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="font-headline text-headline-sm text-on-surface">Learnix</span>
        </Link>

        <nav aria-label={navLabel} className="flex flex-col gap-xs">
          {items.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-sm px-sm py-sm rounded font-label text-label-lg transition-colors duration-state-change ${
                  active
                    ? 'bg-sage text-on-sage'
                    : 'text-on-surface hover:bg-background'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${active ? 'text-on-sage' : 'text-muted-stone'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-md border-t border-border-muted flex flex-col gap-xs">
        <Link
          href="/account"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-sm px-sm py-sm rounded font-label text-label-md text-on-surface hover:bg-background"
        >
          <span className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-sm shrink-0">
            {getInitials(user.name)}
          </span>
          <div className="flex flex-col min-w-0">
            <span className="truncate">{user.name}</span>
            <span className="font-body text-label-sm text-muted-stone">{subtitle}</span>
          </div>
        </Link>
        <button
          type="button"
          disabled={isLoggingOut}
          onClick={() => void logout()}
          className="flex items-center gap-sm px-sm py-xs rounded font-label text-label-md text-muted-stone hover:text-on-surface hover:bg-background text-left"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>{isLoggingOut ? 'Signing out...' : 'Sign out'}</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-[240px] shrink-0 bg-surface border-r border-border-muted flex-col justify-between min-h-screen sticky top-0 max-h-screen">
        {sidebarBody}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-charcoal/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[260px] max-w-[85vw] bg-surface border-r border-border-muted flex flex-col justify-between min-h-screen">
            <div className="absolute top-3 right-3">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-sm rounded border border-border-muted text-on-surface hover:bg-background"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {sidebarBody}
          </aside>
        </div>
      ) : null}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-surface border-b border-border-muted px-md sm:px-lg lg:px-xl h-16 flex items-center justify-between gap-md">
          <div className="flex items-center gap-sm min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-sm rounded border border-border-muted text-on-surface hover:bg-background"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <h1 className="font-headline text-headline-md text-on-surface truncate">{title}</h1>
          </div>
          {headerAction ? (
            <div className="shrink-0">{headerAction}</div>
          ) : (
            <Link
              href="/courses"
              className="font-label text-label-md text-primary hover:text-primary-hover shrink-0"
            >
              Browse catalog
            </Link>
          )}
        </header>

        <main className="flex-1 max-w-6xl w-full px-md sm:px-lg lg:px-xl py-xl flex flex-col gap-xl">
          {children}
        </main>
      </div>
    </div>
  );
}
