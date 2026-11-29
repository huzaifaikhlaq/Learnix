'use client';

import { useQueries, useQuery } from '@tanstack/react-query';
import { Award, BookOpen, PlayCircle, Video } from 'lucide-react';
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
  devCertificatesFixture,
  devCoursesFixture,
  devEnrollmentsFixture,
  devLiveClassesFixture,
  isDevFixturesAllowed,
} from '@/lib/fixtures/dev-fixtures';
import { queryKeys } from '@/lib/query/keys';
import { formatUtcDate, formatUtcDateTime } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type { Certificate, Course, Enrollment, LiveClass, Paginated } from '@/types/api';

export function StudentOverviewView() {
  const { user } = useAuth();
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.student.enrollments(user?.id ?? 'anon'),
    queryFn: () => apiFetch<Paginated<Enrollment>>('/api/v1/me/enrollments?page=1&pageSize=20'),
    enabled: Boolean(user) && !useFixtures,
  });

  const certificatesQuery = useQuery({
    queryKey: queryKeys.student.certificates(user?.id ?? 'anon'),
    queryFn: () => apiFetch<Certificate[]>('/api/v1/me/certificates'),
    enabled: Boolean(user) && !useFixtures,
  });

  const enrollments = useMemo(
    () => (useFixtures ? devEnrollmentsFixture.items : enrollmentsQuery.data?.items ?? []),
    [useFixtures, enrollmentsQuery.data],
  );

  const courseQueries = useQueries({
    queries: enrollments.slice(0, 6).map((enrollment) => ({
      queryKey: queryKeys.courses.detail(enrollment.courseId, user?.id),
      queryFn: () => apiFetch<Course>(`/api/v1/courses/${enrollment.courseId}`),
      enabled: Boolean(user) && !useFixtures,
    })),
  });

  const liveClassQueries = useQueries({
    queries: enrollments.slice(0, 3).map((enrollment) => ({
      queryKey: queryKeys.student.liveClasses(user?.id ?? 'anon', enrollment.courseId),
      queryFn: () => apiFetch<LiveClass[]>(`/api/v1/courses/${enrollment.courseId}/live-classes`),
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

  const upcomingClasses: LiveClass[] = useFixtures
    ? devLiveClassesFixture
    : liveClassQueries
        .flatMap((q) => q.data ?? [])
        .filter((lc) => lc.status === 'SCHEDULED')
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const certificates = useFixtures ? devCertificatesFixture : certificatesQuery.data ?? [];
  const overallProgress =
    enrollments.length > 0
      ? Math.round(
          enrollments.reduce((sum, e) => sum + e.progressPercent, 0) / enrollments.length,
        )
      : 0;

  const primaryEnrollment = enrollments[0];
  const primaryCourse = primaryEnrollment ? courseMap.get(primaryEnrollment.courseId) : undefined;

  return (
    <DashboardShell user={user} title="Overview">
      {useFixtures ? <DevFixtureNotice onDisable={() => setUseFixtures(false)} /> : null}

      {/* Compact Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h2 className="font-headline text-headline-lg text-on-background">
            Welcome back, {user.name.split(' ')[0]}
          </h2>
          <p className="font-body text-body-md text-muted-stone tabular-nums">
            You are enrolled in {enrollments.length}{' '}
            {enrollments.length === 1 ? 'course' : 'courses'} and have {upcomingClasses.length}{' '}
            upcoming live {upcomingClasses.length === 1 ? 'session' : 'sessions'}.
          </p>
        </div>
        <div className="flex items-center gap-md text-body-md text-muted-stone tabular-nums">
          <span>
            Overall progress:{' '}
            <strong className="text-on-background font-semibold">{overallProgress}%</strong>
          </span>
        </div>
      </div>

      {!useFixtures && enrollmentsQuery.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : !useFixtures && enrollmentsQuery.isError ? (
        <ErrorBanner
          error={enrollmentsQuery.error}
          title="Unable to load your student overview"
          onRetry={() => void enrollmentsQuery.refetch()}
          onEnableDevFixtures={() => setUseFixtures(true)}
        />
      ) : enrollments.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" aria-hidden="true" />}
          title="No enrolled courses yet"
          description="Browse the course catalog to enroll in a free course or purchase a paid course."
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
        <>
          {/* Continue Learning Featured Card */}
          {primaryEnrollment ? (
            <section aria-label="Continue learning" className="flex flex-col gap-md">
              <h2 className="font-headline text-headline-sm text-on-background">
                Continue learning
              </h2>
              <div className="bg-surface rounded-md border border-border-muted overflow-hidden grid grid-cols-1 md:grid-cols-12">
                <div className="md:col-span-5 aspect-video md:aspect-auto bg-sage/30 border-b md:border-b-0 md:border-r border-border-muted flex items-center justify-center">
                  <BookOpen className="w-10 h-10 text-primary/70" aria-hidden="true" />
                </div>
                <div className="md:col-span-7 p-lg flex flex-col justify-between gap-lg">
                  <div className="flex flex-col gap-sm">
                    <div className="flex items-center justify-between gap-sm">
                      <span className="font-label text-label-sm text-muted-stone">
                        {primaryCourse?.instructorName ?? 'Course enrollment'}
                      </span>
                      <span className="font-label text-label-sm text-primary tabular-nums">
                        {Math.round(primaryEnrollment.progressPercent)}% complete
                      </span>
                    </div>
                    <h3 className="font-headline text-headline-md text-on-surface">
                      {primaryCourse?.title ?? `Course ${primaryEnrollment.courseId.slice(0, 8)}`}
                    </h3>
                    <div className="w-full h-2 rounded-full bg-sage overflow-hidden mt-xs">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${Math.min(100, Math.round(primaryEnrollment.progressPercent))}%` }}
                      />
                    </div>
                    <span className="font-label text-label-sm text-muted-stone tabular-nums">
                      {primaryEnrollment.completedLessons} of {primaryEnrollment.totalLessons}{' '}
                      lessons completed · {primaryEnrollment.passedRequiredQuizzes} of{' '}
                      {primaryEnrollment.totalRequiredQuizzes} required quizzes passed
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-sm">
                    <Link
                      href={`/learn/${primaryEnrollment.courseId}`}
                      className="inline-flex items-center justify-center gap-sm px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg"
                    >
                      <PlayCircle className="w-4 h-4" aria-hidden="true" />
                      <span>Resume lesson</span>
                    </Link>
                    <Link
                      href={`/courses/${primaryEnrollment.courseId}`}
                      className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-surface text-on-surface border border-border-muted hover:bg-background font-label text-label-lg"
                    >
                      Course overview
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          ) : null}

          {/* Two-Column Secondary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
            {/* Enrolled Courses */}
            <section className="lg:col-span-7 flex flex-col gap-md">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-sm text-on-background">
                  Enrolled courses
                </h2>
                <Link
                  href="/student/courses"
                  className="font-label text-label-md text-primary hover:text-primary-hover"
                >
                  View all
                </Link>
              </div>
              <div className="bg-surface rounded-md border border-border-muted divide-y divide-border-muted">
                {enrollments.slice(0, 5).map((enrollment) => {
                  const course = courseMap.get(enrollment.courseId);
                  const pct = Math.round(enrollment.progressPercent);
                  return (
                    <Link
                      key={enrollment.id}
                      href={`/learn/${enrollment.courseId}`}
                      className="p-md flex items-center justify-between gap-md hover:bg-background/60 transition-colors duration-state-change"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-title-md text-on-surface truncate">
                          {course?.title ?? `Course ${enrollment.courseId.slice(0, 8)}`}
                        </span>
                        <span className="font-body text-body-md text-muted-stone">
                          {course?.instructorName ?? `Enrolled ${formatUtcDate(enrollment.enrolledAt)}`}
                        </span>
                      </div>
                      {pct >= 100 && enrollment.certificateEligible ? (
                        <Badge variant="success">Completed</Badge>
                      ) : (
                        <span className="font-label text-label-md text-primary tabular-nums shrink-0">
                          {pct}%
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </section>

            {/* Upcoming Live Classes & Certificates */}
            <div className="lg:col-span-5 flex flex-col gap-xl">
              <section className="flex flex-col gap-md">
                <h2 className="font-headline text-headline-sm text-on-background">
                  Upcoming live classes
                </h2>
                {upcomingClasses.length === 0 ? (
                  <div className="bg-surface rounded-md border border-border-muted p-md">
                    <p className="font-body text-body-md text-muted-stone">
                      No upcoming live classes scheduled for your courses.
                    </p>
                  </div>
                ) : (
                  upcomingClasses.slice(0, 2).map((lc) => (
                    <div
                      key={lc.id}
                      className="bg-surface rounded-md border border-border-muted p-md flex flex-col gap-sm"
                    >
                      <div className="flex items-center justify-between gap-sm">
                        <Badge variant="status">Scheduled</Badge>
                        <span className="font-label text-label-sm text-muted-stone tabular-nums">
                          {formatUtcDateTime(lc.startsAt)}
                        </span>
                      </div>
                      <h3 className="font-title text-title-md text-on-surface">{lc.title}</h3>
                      <Link
                        href={`/live/${lc.id}`}
                        className="inline-flex items-center gap-xs font-label text-label-md text-primary hover:text-primary-hover pt-xs"
                      >
                        <Video className="w-4 h-4" aria-hidden="true" />
                        <span>Open live classroom</span>
                      </Link>
                    </div>
                  ))
                )}
              </section>

              <section className="flex flex-col gap-md">
                <div className="flex items-center justify-between">
                  <h2 className="font-headline text-headline-sm text-on-background">
                    Earned certificates
                  </h2>
                  <Link
                    href="/student/certificates"
                    className="font-label text-label-md text-primary hover:text-primary-hover"
                  >
                    All certificates
                  </Link>
                </div>
                {certificates.length === 0 ? (
                  <div className="bg-surface rounded-md border border-border-muted p-md">
                    <p className="font-body text-body-md text-muted-stone">
                      Complete all required lessons and quizzes in a course to earn a certificate.
                    </p>
                  </div>
                ) : (
                  certificates.slice(0, 2).map((cert) => (
                    <div
                      key={cert.id}
                      className="bg-surface rounded-md border border-border-muted p-md flex items-center justify-between gap-md"
                    >
                      <div className="flex items-center gap-sm min-w-0">
                        <Award className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-title-md text-on-surface truncate">
                            {cert.courseTitle}
                          </span>
                          <span className="font-label text-label-sm text-muted-stone tabular-nums">
                            Issued {formatUtcDate(cert.issuedAt)}
                          </span>
                        </div>
                      </div>
                      <Link
                        href={`/student/certificates/${cert.id}`}
                        className="font-label text-label-md text-primary hover:text-primary-hover shrink-0"
                      >
                        View
                      </Link>
                    </div>
                  ))
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </DashboardShell>
  );
}
