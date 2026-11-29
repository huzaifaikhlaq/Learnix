'use client';

import { useQuery } from '@tanstack/react-query';
import { BookOpen, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import {
  DevFixtureNotice,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
} from '@/components/shared/states';
import { Badge } from '@/components/ui/badge';
import { apiFetch } from '@/lib/api/client';
import {
  devCoursesFixture,
  devInstructorAnalyticsFixture,
  devInstructorEarningsFixture,
  isDevFixturesAllowed,
} from '@/lib/fixtures/dev-fixtures';
import { queryKeys } from '@/lib/query/keys';
import { formatPriceCents, formatUsd } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type {
  Course,
  InstructorAnalytics,
  InstructorEarnings,
  Paginated,
} from '@/types/api';

export function InstructorOverviewView() {
  const { user } = useAuth();
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );

  const coursesQuery = useQuery({
    queryKey: queryKeys.instructor.courses(user?.id ?? 'anon'),
    queryFn: () => apiFetch<Paginated<Course>>('/api/v1/instructor/courses?page=1&pageSize=20'),
    enabled: Boolean(user) && !useFixtures,
  });

  const analyticsQuery = useQuery({
    queryKey: queryKeys.instructor.analytics(user?.id ?? 'anon'),
    queryFn: () => apiFetch<InstructorAnalytics>('/api/v1/instructor/analytics'),
    enabled: Boolean(user) && !useFixtures,
  });

  const earningsQuery = useQuery({
    queryKey: queryKeys.instructor.earnings(user?.id ?? 'anon', 1),
    queryFn: () =>
      apiFetch<InstructorEarnings>('/api/v1/billing/instructor/earnings?page=1&pageSize=5'),
    enabled: Boolean(user) && !useFixtures,
  });

  if (!user) return null;

  const courses = useFixtures ? devCoursesFixture : coursesQuery.data?.items ?? [];
  const analytics = useFixtures ? devInstructorAnalyticsFixture : analyticsQuery.data;
  const earnings = useFixtures ? devInstructorEarningsFixture : earningsQuery.data;

  const publishedCount = courses.filter((c) => c.status === 'PUBLISHED').length;
  const draftCount = courses.filter((c) => c.status === 'DRAFT').length;

  return (
    <DashboardShell
      user={user}
      title="Instructor overview"
      headerAction={
        <Link
          href="/instructor/courses/new"
          className="inline-flex items-center gap-xs px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Create course</span>
        </Link>
      }
    >
      {useFixtures ? <DevFixtureNotice onDisable={() => setUseFixtures(false)} /> : null}

      {/* Summary Metrics (Stitch Screen 26) */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-md">
        <div className="bg-surface rounded-md border border-border-muted p-lg flex flex-col gap-xs">
          <span className="font-label text-label-sm text-muted-stone">Total courses</span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {analytics?.courseCount ?? courses.length}
          </span>
          <span className="font-body text-label-sm text-muted-stone tabular-nums">
            {publishedCount} published · {draftCount} draft
          </span>
        </div>
        <div className="bg-surface rounded-md border border-border-muted p-lg flex flex-col gap-xs">
          <span className="font-label text-label-sm text-muted-stone">Enrolled students</span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {analytics?.studentCount ?? 0}
          </span>
          <span className="font-body text-label-sm text-muted-stone tabular-nums">
            {analytics?.completionCount ?? 0} completions
          </span>
        </div>
        <div className="bg-surface rounded-md border border-border-muted p-lg flex flex-col gap-xs">
          <span className="font-label text-label-sm text-muted-stone">Recorded net earnings</span>
          <span className="font-headline text-headline-lg text-primary tabular-nums">
            {earnings ? formatUsd(earnings.netCents, earnings.currency) : '—'}
          </span>
          <span className="font-body text-label-sm text-muted-stone">
            Internal ledger estimate (80% share)
          </span>
        </div>
      </section>

      {!useFixtures && coursesQuery.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : !useFixtures && coursesQuery.isError ? (
        <ErrorBanner
          error={coursesQuery.error}
          title="Unable to load instructor courses"
          onRetry={() => void coursesQuery.refetch()}
          onEnableDevFixtures={() => setUseFixtures(true)}
        />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" aria-hidden="true" />}
          title="Create your first course"
          description="Start with a draft course, add sections and lessons, upload MP4 videos, and publish when ready."
          action={
            <Link
              href="/instructor/courses/new"
              className="inline-flex items-center gap-xs px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Create course</span>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
          <section className="lg:col-span-8 flex flex-col gap-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-on-background">Your courses</h2>
              <Link
                href="/instructor/courses"
                className="font-label text-label-md text-primary hover:text-primary-hover"
              >
                Manage all courses
              </Link>
            </div>
            <div className="bg-surface rounded-md border border-border-muted divide-y divide-border-muted">
              {courses.slice(0, 5).map((course) => (
                <div key={course.id} className="p-md flex items-center justify-between gap-md">
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-sm">
                      <span className="font-title text-title-md text-on-surface truncate">
                        {course.title}
                      </span>
                      <Badge variant={course.status === 'PUBLISHED' ? 'success' : 'neutral'}>
                        {course.status}
                      </Badge>
                    </div>
                    <span className="font-body text-body-md text-muted-stone tabular-nums">
                      {course.sectionCount} sections · {course.lessonCount} lessons ·{' '}
                      {formatPriceCents(course.priceCents, course.currency)}
                    </span>
                  </div>
                  <Link
                    href={`/instructor/courses/${course.id}/edit`}
                    className="px-md py-xs rounded border border-border-muted bg-surface hover:bg-background font-label text-label-md text-on-surface shrink-0"
                  >
                    Manage
                  </Link>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-4 flex flex-col gap-md">
            <h2 className="font-headline text-headline-sm text-on-background">Quick links</h2>
            <div className="bg-surface rounded-md border border-border-muted p-md flex flex-col gap-sm">
              <Link
                href="/instructor/classes"
                className="px-md py-sm rounded border border-border-muted hover:bg-background font-label text-label-md text-on-surface"
              >
                Schedule &amp; manage live classes
              </Link>
              <Link
                href="/instructor/earnings"
                className="px-md py-sm rounded border border-border-muted hover:bg-background font-label text-label-md text-on-surface"
              >
                View earnings &amp; ledger
              </Link>
            </div>
          </section>
        </div>
      )}
    </DashboardShell>
  );
}
