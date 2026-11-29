'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  BookOpen,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  FileText,
  PlayCircle,
  Video,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  DevFixtureNotice,
  ErrorBanner,
  LoadingSkeleton,
} from '@/components/shared/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api/client';
import { devCourseDetailFixture, isDevFixturesAllowed } from '@/lib/fixtures/dev-fixtures';
import { queryKeys } from '@/lib/query/keys';
import { formatPriceCents, getInitials } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type { CheckoutResponse, CourseDetail, Enrollment, Paginated } from '@/types/api';

export function CourseDetailView({ courseId }: { courseId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );
  const [actionError, setActionError] = useState<unknown>(null);

  const courseQuery = useQuery({
    queryKey: queryKeys.courses.detail(courseId, user?.id),
    queryFn: () => apiFetch<CourseDetail>(`/api/v1/courses/${courseId}`),
    enabled: !useFixtures,
  });

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.student.enrollments(user?.id ?? 'anon'),
    queryFn: () => apiFetch<Paginated<Enrollment>>('/api/v1/me/enrollments?page=1&pageSize=100'),
    enabled: Boolean(user) && !useFixtures,
  });

  const freeEnrollMutation = useMutation({
    mutationFn: () =>
      apiFetch<Enrollment>(`/api/v1/courses/${courseId}/enroll`, {
        method: 'POST',
        body: {},
      }),
    onSuccess: async () => {
      setActionError(null);
      if (user) {
        await queryClient.invalidateQueries({ queryKey: queryKeys.student.enrollments(user.id) });
      }
      router.push(`/learn/${courseId}`);
    },
    onError: (err) => setActionError(err),
  });

  const checkoutMutation = useMutation({
    mutationFn: () =>
      apiFetch<CheckoutResponse>('/api/v1/billing/checkout', {
        method: 'POST',
        body: {
          courseId,
          clientRequestId: crypto.randomUUID(),
        },
      }),
    onSuccess: (data) => {
      setActionError(null);
      window.location.assign(data.checkoutUrl);
    },
    onError: (err) => setActionError(err),
  });

  if (!useFixtures && courseQuery.isLoading) {
    return (
      <div className="max-w-7xl w-full mx-auto px-md sm:px-lg lg:px-xl py-xl lg:py-2xl">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (!useFixtures && courseQuery.isError) {
    return (
      <div className="max-w-7xl w-full mx-auto px-md sm:px-lg lg:px-xl py-xl lg:py-2xl">
        <ErrorBanner
          error={courseQuery.error}
          title="Unable to load course details"
          onRetry={() => void courseQuery.refetch()}
          onEnableDevFixtures={() => setUseFixtures(true)}
        />
      </div>
    );
  }

  const course = useFixtures ? devCourseDetailFixture : courseQuery.data;
  if (!course) return null;

  const isEnrolled =
    !useFixtures &&
    Boolean(enrollmentsQuery.data?.items.some((e) => e.courseId === course.id));
  const isOwner = Boolean(user && user.id === course.instructorId);
  const isFree = course.priceCents === 0;

  return (
    <div className="max-w-7xl w-full mx-auto px-md sm:px-lg lg:px-xl py-xl lg:py-2xl flex flex-col gap-lg">
      {useFixtures ? <DevFixtureNotice onDisable={() => setUseFixtures(false)} /> : null}

      {/* Breadcrumbs */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-sm font-label text-label-md text-muted-stone"
      >
        <Link href="/courses" className="hover:text-primary transition-colors duration-state-change">
          Explore courses
        </Link>
        <ChevronRight className="w-4 h-4" aria-hidden="true" />
        <span className="text-on-background truncate">{course.title}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl lg:gap-2xl items-start">
        {/* Main Content Column */}
        <div className="lg:col-span-8 flex flex-col gap-2xl">
          <section className="flex flex-col gap-md">
            <div className="flex flex-wrap items-center gap-sm">
              <Badge variant="status">{course.status}</Badge>
              <span className="font-label text-label-sm text-muted-stone tabular-nums">
                {course.sectionCount} {course.sectionCount === 1 ? 'section' : 'sections'} ·{' '}
                {course.lessonCount} {course.lessonCount === 1 ? 'lesson' : 'lessons'}
              </span>
            </div>

            <h1 className="font-headline text-headline-lg text-on-background text-balance">
              {course.title}
            </h1>
            <p className="font-body text-body-lg text-muted-stone max-w-prose text-pretty">
              {course.description}
            </p>

            {/* Instructor Attribution */}
            <div className="flex items-center gap-md pt-sm border-t border-border-muted">
              <div className="w-10 h-10 rounded-full bg-sage text-on-sage flex items-center justify-center font-headline text-title-md">
                {getInitials(course.instructorName)}
              </div>
              <div className="flex flex-col">
                <span className="font-title text-title-md text-on-background">
                  {course.instructorName}
                </span>
                <span className="font-body text-body-md text-muted-stone">Course Instructor</span>
              </div>
            </div>
          </section>

          {/* Course Curriculum */}
          <section className="flex flex-col gap-md">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-xs">
              <h2 className="font-headline text-headline-md text-on-background">
                Course curriculum
              </h2>
              <span className="font-label text-label-md text-muted-stone tabular-nums">
                {course.sections.length} sections · {course.lessonCount} lessons
              </span>
            </div>

            {course.sections.length === 0 ? (
              <div className="bg-surface rounded-md border border-border-muted p-lg">
                <p className="font-body text-body-md text-muted-stone">
                  No sections have been added to this curriculum yet.
                </p>
              </div>
            ) : (
              <div className="bg-surface rounded-md border border-border-muted overflow-hidden divide-y divide-border-muted">
                {course.sections.map((section, idx) => (
                  <details key={section.id} open={idx === 0} className="group">
                    <summary className="flex items-center justify-between gap-md px-lg py-md cursor-pointer list-none hover:bg-background/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary">
                      <div className="flex flex-col gap-xs">
                        <span className="font-title text-title-md text-on-surface">
                          {section.title}
                        </span>
                        <span className="font-label text-label-sm text-muted-stone tabular-nums">
                          {section.lessons.length}{' '}
                          {section.lessons.length === 1 ? 'lesson' : 'lessons'}
                        </span>
                      </div>
                      <ChevronDown
                        className="w-5 h-5 text-muted-stone transition-transform duration-state-change group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="border-t border-border-muted bg-background/40 divide-y divide-border-muted">
                      {section.lessons.map((lesson) => (
                        <div
                          key={lesson.id}
                          className="flex items-center justify-between px-lg py-sm gap-sm"
                        >
                          <div className="flex items-center gap-sm min-w-0">
                            {lesson.kind === 'VIDEO' ? (
                              <PlayCircle
                                className="w-4 h-4 text-primary shrink-0"
                                aria-hidden="true"
                              />
                            ) : (
                              <FileText
                                className="w-4 h-4 text-muted-stone shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <span className="font-body text-body-md text-on-surface truncate">
                              {lesson.title}
                            </span>
                          </div>
                          <span className="font-label text-label-sm text-muted-stone shrink-0">
                            {lesson.kind === 'VIDEO' ? 'Video' : 'Reading'}
                            {lesson.required ? '' : ' · Optional'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            )}
          </section>

          {/* Quizzes & Certificate Info */}
          <section className="border-t border-border-muted pt-lg grid grid-cols-1 sm:grid-cols-2 gap-lg">
            <div className="flex items-start gap-md">
              <CheckSquare className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div className="flex flex-col gap-xs">
                <h3 className="font-headline text-headline-sm text-on-background">
                  Quizzes included
                </h3>
                <p className="font-body text-body-md text-muted-stone">
                  Multiple-choice assessments with server-side grading and immediate score feedback.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-md">
              <Award className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div className="flex flex-col gap-xs">
                <h3 className="font-headline text-headline-sm text-on-background">
                  Completion certificate
                </h3>
                <p className="font-body text-body-md text-muted-stone">
                  Downloadable PDF certificate issued upon completing all required lessons and
                  quizzes.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Enrollment Panel */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="bg-surface text-on-surface rounded-md border border-border-muted overflow-hidden flex flex-col">
            <div className="aspect-video w-full bg-sage/30 relative border-b border-border-muted flex items-center justify-center">
              {course.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={course.thumbnailUrl}
                  alt={course.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <BookOpen className="w-10 h-10 text-primary/70" aria-hidden="true" />
              )}
            </div>

            <div className="p-lg flex flex-col gap-lg">
              <div className="flex items-center justify-between gap-sm">
                <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                  {formatPriceCents(course.priceCents, course.currency)}
                </span>
                <span className="font-label text-label-sm text-muted-stone">
                  {isFree ? 'Free enrollment' : 'One-time purchase'}
                </span>
              </div>

              {actionError ? <ErrorBanner error={actionError} title="Action failed" /> : null}

              <div className="flex flex-col gap-sm">
                {isEnrolled || isOwner || useFixtures ? (
                  <Link
                    href={`/learn/${course.id}`}
                    className="w-full inline-flex items-center justify-center gap-sm px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg transition-colors duration-state-change"
                  >
                    {isOwner ? 'Preview course classroom' : 'Continue learning'}
                  </Link>
                ) : !user ? (
                  <Link
                    href={`/login?next=${encodeURIComponent(`/courses/${course.id}`)}`}
                    className="w-full inline-flex items-center justify-center gap-sm px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg transition-colors duration-state-change"
                  >
                    Sign in to {isFree ? 'enroll' : 'purchase'}
                  </Link>
                ) : isFree ? (
                  <Button
                    disabled={freeEnrollMutation.isPending}
                    onClick={() => freeEnrollMutation.mutate()}
                    className="w-full"
                  >
                    {freeEnrollMutation.isPending ? 'Enrolling...' : 'Enroll for free'}
                  </Button>
                ) : (
                  <Button
                    disabled={checkoutMutation.isPending}
                    onClick={() => checkoutMutation.mutate()}
                    className="w-full"
                  >
                    {checkoutMutation.isPending
                      ? 'Redirecting to Stripe...'
                      : `Purchase course (${formatPriceCents(course.priceCents, course.currency)})`}
                  </Button>
                )}

                {isOwner ? (
                  <Link
                    href={`/instructor/courses/${course.id}/edit`}
                    className="w-full text-center font-label text-label-md text-primary hover:text-primary-hover py-xs"
                  >
                    Manage in instructor workspace
                  </Link>
                ) : null}
              </div>

              <div className="border-t border-border-muted pt-md flex flex-col gap-sm">
                <div className="flex items-center justify-between font-body text-body-md">
                  <span className="text-muted-stone flex items-center gap-sm">
                    <PlayCircle className="w-4 h-4" aria-hidden="true" />
                    Lessons
                  </span>
                  <span className="text-on-surface tabular-nums">{course.lessonCount} lessons</span>
                </div>
                <div className="flex items-center justify-between font-body text-body-md">
                  <span className="text-muted-stone flex items-center gap-sm">
                    <Video className="w-4 h-4" aria-hidden="true" />
                    Live classes
                  </span>
                  <span className="text-on-surface">Course schedule</span>
                </div>
                <div className="flex items-center justify-between font-body text-body-md">
                  <span className="text-muted-stone flex items-center gap-sm">
                    <Award className="w-4 h-4" aria-hidden="true" />
                    Certificate
                  </span>
                  <span className="text-on-surface">PDF included</span>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
