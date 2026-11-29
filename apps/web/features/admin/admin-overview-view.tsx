'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { ErrorBanner, LoadingSkeleton } from '@/components/shared/states';
import { Badge } from '@/components/ui/badge';
import { apiFetch } from '@/lib/api/client';
import { queryKeys } from '@/lib/query/keys';
import { useAuth } from '@/providers/auth-provider';
import type {
  AdminCoreAnalytics,
  AdminIdentityAnalytics,
  Course,
  Paginated,
  User,
} from '@/types/api';

export function AdminOverviewView() {
  const { user } = useAuth();

  const identityAnalyticsQuery = useQuery({
    queryKey: queryKeys.admin.identityAnalytics(user?.id ?? 'anon'),
    queryFn: () => apiFetch<AdminIdentityAnalytics>('/api/v1/admin/identity-analytics'),
    enabled: Boolean(user),
  });

  const coreAnalyticsQuery = useQuery({
    queryKey: queryKeys.admin.coreAnalytics(user?.id ?? 'anon'),
    queryFn: () => apiFetch<AdminCoreAnalytics>('/api/v1/admin/analytics'),
    enabled: Boolean(user),
  });

  const usersQuery = useQuery({
    queryKey: queryKeys.admin.users(user?.id ?? 'anon', 1),
    queryFn: () => apiFetch<Paginated<User>>('/api/v1/admin/users?page=1&pageSize=5'),
    enabled: Boolean(user),
  });

  const coursesQuery = useQuery({
    queryKey: queryKeys.admin.courses(user?.id ?? 'anon', 1),
    queryFn: () => apiFetch<Paginated<Course>>('/api/v1/admin/courses?page=1&pageSize=5'),
    enabled: Boolean(user),
  });

  if (!user) return null;

  return (
    <DashboardShell user={user} title="Platform overview">
      {/* Operational Summaries (Stitch Screen 42) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-md">
        <div className="bg-surface rounded-md border border-border-muted p-lg flex flex-col gap-xs">
          <span className="font-label text-label-sm text-muted-stone">Total users</span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {identityAnalyticsQuery.data?.users ?? '—'}
          </span>
        </div>
        <div className="bg-surface rounded-md border border-border-muted p-lg flex flex-col gap-xs">
          <span className="font-label text-label-sm text-muted-stone">Active instructors</span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {identityAnalyticsQuery.data?.activeInstructors ?? '—'}
          </span>
        </div>
        <div className="bg-surface rounded-md border border-border-muted p-lg flex flex-col gap-xs">
          <span className="font-label text-label-sm text-muted-stone">Total courses</span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {coreAnalyticsQuery.data?.courses ?? '—'}
          </span>
        </div>
        <div className="bg-surface rounded-md border border-border-muted p-lg flex flex-col gap-xs">
          <span className="font-label text-label-sm text-muted-stone">Enrollments</span>
          <span className="font-headline text-headline-lg text-primary tabular-nums">
            {coreAnalyticsQuery.data?.enrollments ?? '—'}
          </span>
        </div>
      </section>

      {identityAnalyticsQuery.isError ? (
        <ErrorBanner
          error={identityAnalyticsQuery.error}
          title="Unable to load Identity analytics"
          onRetry={() => void identityAnalyticsQuery.refetch()}
        />
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
        {/* Recent Users (Live Identity Service) */}
        <section className="lg:col-span-6 bg-surface rounded-md border border-border-muted overflow-hidden">
          <div className="px-lg py-md border-b border-border-muted flex items-center justify-between">
            <h2 className="font-headline text-headline-sm text-on-surface">Recent accounts</h2>
            <Link
              href="/admin/users"
              className="font-label text-label-md text-primary hover:text-primary-hover"
            >
              Manage users
            </Link>
          </div>
          {usersQuery.isLoading ? (
            <div className="p-md">
              <LoadingSkeleton rows={2} />
            </div>
          ) : usersQuery.isError ? (
            <div className="p-md">
              <ErrorBanner error={usersQuery.error} title="Unable to load users" />
            </div>
          ) : (
            <div className="divide-y divide-border-muted">
              {(usersQuery.data?.items ?? []).map((u) => (
                <div key={u.id} className="px-lg py-md flex items-center justify-between gap-sm">
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-on-surface truncate">
                      {u.name}
                    </span>
                    <span className="font-body text-label-sm text-muted-stone truncate">
                      {u.email} · {u.role}
                    </span>
                  </div>
                  <Badge variant={u.active ? 'success' : 'error'}>
                    {u.active ? 'Active' : 'Suspended'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Courses (Core LMS) */}
        <section className="lg:col-span-6 bg-surface rounded-md border border-border-muted overflow-hidden">
          <div className="px-lg py-md border-b border-border-muted flex items-center justify-between">
            <h2 className="font-headline text-headline-sm text-on-surface">Courses</h2>
            <Link
              href="/admin/courses"
              className="font-label text-label-md text-primary hover:text-primary-hover"
            >
              Manage courses
            </Link>
          </div>
          {coursesQuery.isLoading ? (
            <div className="p-md">
              <LoadingSkeleton rows={2} />
            </div>
          ) : coursesQuery.isError ? (
            <div className="p-md">
              <ErrorBanner error={coursesQuery.error} title="Core course list pending" />
            </div>
          ) : (
            <div className="divide-y divide-border-muted">
              {(coursesQuery.data?.items ?? []).map((c) => (
                <div key={c.id} className="px-lg py-md flex items-center justify-between gap-sm">
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-on-surface truncate">
                      {c.title}
                    </span>
                    <span className="font-body text-label-sm text-muted-stone truncate">
                      {c.instructorName}
                    </span>
                  </div>
                  <Badge variant={c.status === 'PUBLISHED' ? 'success' : 'neutral'}>
                    {c.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
