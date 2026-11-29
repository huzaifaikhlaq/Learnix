'use client';

import { useQuery } from '@tanstack/react-query';
import { Library, Plus } from 'lucide-react';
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
import { devCoursesFixture, isDevFixturesAllowed } from '@/lib/fixtures/dev-fixtures';
import { queryKeys } from '@/lib/query/keys';
import { formatPriceCents } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type { Course, Paginated } from '@/types/api';

export function InstructorCoursesView() {
  const { user } = useAuth();
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );

  const coursesQuery = useQuery({
    queryKey: queryKeys.instructor.courses(user?.id ?? 'anon'),
    queryFn: () => apiFetch<Paginated<Course>>('/api/v1/instructor/courses?page=1&pageSize=100'),
    enabled: Boolean(user) && !useFixtures,
  });

  if (!user) return null;

  const courses = useFixtures ? devCoursesFixture : coursesQuery.data?.items ?? [];

  return (
    <DashboardShell
      user={user}
      title="My courses"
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

      {!useFixtures && coursesQuery.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : !useFixtures && coursesQuery.isError ? (
        <ErrorBanner
          error={coursesQuery.error}
          title="Unable to load your courses"
          onRetry={() => void coursesQuery.refetch()}
          onEnableDevFixtures={() => setUseFixtures(true)}
        />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={<Library className="w-6 h-6" aria-hidden="true" />}
          title="No courses created yet"
          description="Create your first draft course to organize sections, upload video lessons, and build quizzes."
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
        <div className="bg-surface rounded-md border border-border-muted overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-muted bg-background/60">
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">Title</th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">Status</th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">
                  Structure
                </th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone text-right">
                  Price
                </th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-muted font-body text-body-md">
              {courses.map((course) => (
                <tr key={course.id}>
                  <td className="px-lg py-md text-on-surface font-medium">{course.title}</td>
                  <td className="px-lg py-md">
                    <Badge variant={course.status === 'PUBLISHED' ? 'success' : 'neutral'}>
                      {course.status}
                    </Badge>
                  </td>
                  <td className="px-lg py-md text-muted-stone tabular-nums">
                    {course.sectionCount} sections · {course.lessonCount} lessons
                  </td>
                  <td className="px-lg py-md text-right text-on-surface tabular-nums">
                    {formatPriceCents(course.priceCents, course.currency)}
                  </td>
                  <td className="px-lg py-md text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-md">
                      <Link
                        href={`/courses/${course.id}`}
                        className="font-label text-label-md text-muted-stone hover:text-on-surface"
                      >
                        Preview
                      </Link>
                      <Link
                        href={`/instructor/courses/${course.id}/edit`}
                        className="font-label text-label-md text-primary hover:text-primary-hover"
                      >
                        Edit workspace
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardShell>
  );
}
