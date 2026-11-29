'use client';

import { useQueries, useQuery } from '@tanstack/react-query';
import { BookOpen, PlayCircle } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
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
  devEnrollmentsFixture,
  isDevFixturesAllowed,
} from '@/lib/fixtures/dev-fixtures';
import { queryKeys } from '@/lib/query/keys';
import { formatUtcDate } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type { Course, Enrollment, Paginated } from '@/types/api';

export function StudentCoursesView() {
  const { user } = useAuth();
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.student.enrollments(user?.id ?? 'anon'),
    queryFn: () => apiFetch<Paginated<Enrollment>>('/api/v1/me/enrollments?page=1&pageSize=100'),
    enabled: Boolean(user) && !useFixtures,
  });

  const enrollments = useMemo(
    () => (useFixtures ? devEnrollmentsFixture.items : enrollmentsQuery.data?.items ?? []),
    [useFixtures, enrollmentsQuery.data],
  );

  const courseQueries = useQueries({
    queries: enrollments.map((enrollment) => ({
      queryKey: queryKeys.courses.detail(enrollment.courseId, user?.id),
      queryFn: () => apiFetch<Course>(`/api/v1/courses/${enrollment.courseId}`),
      enabled: Boolean(user) && !useFixtures,
    })),
  });

  if (!user) return null;

  const courseMap = new Map<string, Course>();
  if (useFixtures) {
    for (const c of devCoursesFixture) courseMap.set(c.id, c);
  } else {
    for (const q of courseQueries) {
      if (q.data) courseMap.set(q.data.id, q.data);
    }
  }

  return (
    <DashboardShell user={user} title="My learning">
      {useFixtures ? <DevFixtureNotice onDisable={() => setUseFixtures(false)} /> : null}

      <p className="font-body text-body-md text-muted-stone">
        Track progress across your enrolled courses, complete quizzes, and access live sessions.
      </p>

      {!useFixtures && enrollmentsQuery.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : !useFixtures && enrollmentsQuery.isError ? (
        <ErrorBanner
          error={enrollmentsQuery.error}
          title="Unable to load enrolled courses"
          onRetry={() => void enrollmentsQuery.refetch()}
          onEnableDevFixtures={() => setUseFixtures(true)}
        />
      ) : enrollments.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" aria-hidden="true" />}
          title="You have not enrolled in any courses yet"
          description="Explore our catalog to find courses in your area of study."
          action={
            <Link
              href="/courses"
              className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg"
            >
              Explore courses
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-lg">
          {enrollments.map((enrollment) => {
            const course = courseMap.get(enrollment.courseId);
            const pct = Math.round(enrollment.progressPercent);
            return (
              <article
                key={enrollment.id}
                className="bg-surface rounded-md border border-border-muted p-lg flex flex-col justify-between gap-md"
              >
                <div className="flex flex-col gap-sm">
                  <div className="flex items-center justify-between gap-sm">
                    <Badge variant={enrollment.certificateEligible ? 'success' : 'status'}>
                      {enrollment.certificateEligible ? 'Certificate eligible' : enrollment.source}
                    </Badge>
                    <span className="font-label text-label-sm text-muted-stone tabular-nums">
                      Enrolled {formatUtcDate(enrollment.enrolledAt)}
                    </span>
                  </div>
                  <h2 className="font-headline text-headline-sm text-on-surface">
                    {course?.title ?? `Course ${enrollment.courseId.slice(0, 8)}`}
                  </h2>
                  {course?.instructorName ? (
                    <p className="font-body text-body-md text-muted-stone">
                      {course.instructorName}
                    </p>
                  ) : null}

                  <div className="flex flex-col gap-xs pt-xs">
                    <div className="flex items-center justify-between font-label text-label-sm tabular-nums">
                      <span className="text-muted-stone">
                        {enrollment.completedLessons}/{enrollment.totalLessons} lessons ·{' '}
                        {enrollment.passedRequiredQuizzes}/{enrollment.totalRequiredQuizzes} quizzes
                      </span>
                      <span className="text-primary font-semibold">{pct}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-sage overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-sm pt-sm border-t border-border-muted">
                  <Link
                    href={`/learn/${enrollment.courseId}`}
                    className="inline-flex items-center justify-center gap-xs px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-md flex-1"
                  >
                    <PlayCircle className="w-4 h-4" aria-hidden="true" />
                    <span>{pct > 0 ? 'Resume course' : 'Start course'}</span>
                  </Link>
                  <Link
                    href={`/courses/${enrollment.courseId}`}
                    className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-surface border border-border-muted text-on-surface hover:bg-background font-label text-label-md"
                  >
                    Details
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </DashboardShell>
  );
}
