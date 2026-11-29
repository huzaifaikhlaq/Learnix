'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { CourseCard } from '@/components/shared/course-card';
import {
  CardGridSkeleton,
  DevFixtureNotice,
  EmptyState,
  ErrorBanner,
} from '@/components/shared/states';
import { apiFetch } from '@/lib/api/client';
import { devCoursesFixture, isDevFixturesAllowed } from '@/lib/fixtures/dev-fixtures';
import { queryKeys } from '@/lib/query/keys';
import type { Course, Paginated } from '@/types/api';

export function FeaturedCoursesSection() {
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );

  const coursesQuery = useQuery({
    queryKey: queryKeys.courses.publicList({ page: 1, pageSize: 3 }),
    queryFn: () => apiFetch<Paginated<Course>>('/api/v1/courses?page=1&pageSize=3'),
    enabled: !useFixtures,
  });

  const items = useFixtures ? devCoursesFixture.slice(0, 3) : coursesQuery.data?.items ?? [];

  return (
    <section className="max-w-7xl mx-auto px-md sm:px-lg lg:px-xl py-2xl flex flex-col gap-lg">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h2 className="font-headline text-headline-lg text-on-background">Featured courses</h2>
          <p className="font-body text-body-md text-muted-stone">
            Self-paced and instructor-led courses with structured curricula.
          </p>
        </div>
        <Link
          href="/courses"
          className="inline-flex items-center gap-xs font-label text-label-lg text-primary hover:text-primary-hover transition-colors duration-state-change"
        >
          <span>Browse all courses</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>

      {useFixtures ? <DevFixtureNotice onDisable={() => setUseFixtures(false)} /> : null}

      {!useFixtures && coursesQuery.isLoading ? (
        <CardGridSkeleton count={3} />
      ) : !useFixtures && coursesQuery.isError ? (
        <ErrorBanner
          error={coursesQuery.error}
          title="Published courses are currently unavailable"
          onRetry={() => void coursesQuery.refetch()}
          onEnableDevFixtures={() => setUseFixtures(true)}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" aria-hidden="true" />}
          title="No published courses yet"
          description="Published courses will appear here once an instructor publishes their curriculum."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-lg items-stretch">
          {items.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      )}
    </section>
  );
}
