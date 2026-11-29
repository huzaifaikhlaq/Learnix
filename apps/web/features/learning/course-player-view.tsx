'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  PlayCircle,
  Video,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  DevFixtureNotice,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  SuccessBanner,
} from '@/components/shared/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { HlsVideoPlayer } from '@/features/media/hls-video-player';
import { apiFetch } from '@/lib/api/client';
import {
  devLearningStateFixture,
  devLiveClassesFixture,
  isDevFixturesAllowed,
} from '@/lib/fixtures/dev-fixtures';
import { queryKeys } from '@/lib/query/keys';
import { formatUtcDateTime } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type { Certificate, Enrollment, LearningState, Lesson, LiveClass } from '@/types/api';

type FlatLesson = {
  lesson: Lesson;
  sectionTitle: string;
};

export function CoursePlayerView({
  courseId,
  initialLessonId,
}: {
  courseId: string;
  initialLessonId: string | null;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(initialLessonId);
  const [actionError, setActionError] = useState<unknown>(null);
  const [issuedCert, setIssuedCert] = useState<Certificate | null>(null);

  const learningQuery = useQuery({
    queryKey: queryKeys.student.learning(user?.id ?? 'anon', courseId),
    queryFn: () => apiFetch<LearningState>(`/api/v1/courses/${courseId}/learning`),
    enabled: Boolean(user) && !useFixtures,
  });

  const liveClassesQuery = useQuery({
    queryKey: queryKeys.student.liveClasses(user?.id ?? 'anon', courseId),
    queryFn: () => apiFetch<LiveClass[]>(`/api/v1/courses/${courseId}/live-classes`),
    enabled: Boolean(user) && !useFixtures,
  });

  const markCompleteMutation = useMutation({
    mutationFn: (lessonId: string) =>
      apiFetch<Enrollment>(`/api/v1/lessons/${lessonId}/progress`, {
        method: 'PUT',
        body: { completed: true },
      }),
    onSuccess: async () => {
      setActionError(null);
      if (user) {
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: queryKeys.student.learning(user.id, courseId),
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.student.enrollments(user.id),
          }),
        ]);
      }
    },
    onError: (err) => setActionError(err),
  });

  const issueCertificateMutation = useMutation({
    mutationFn: () =>
      apiFetch<Certificate>(`/api/v1/courses/${courseId}/certificate`, {
        method: 'POST',
        body: {},
      }),
    onSuccess: async (cert) => {
      setActionError(null);
      setIssuedCert(cert);
      if (user) {
        await queryClient.invalidateQueries({
          queryKey: queryKeys.student.certificates(user.id),
        });
      }
    },
    onError: (err) => setActionError(err),
  });

  const state = useFixtures ? devLearningStateFixture : learningQuery.data;
  const liveClasses = useFixtures ? devLiveClassesFixture : liveClassesQuery.data ?? [];

  const flatLessons: FlatLesson[] = useMemo(() => {
    if (!state) return [];
    return state.course.sections
      .slice()
      .sort((a, b) => a.position - b.position)
      .flatMap((section) =>
        section.lessons
          .slice()
          .sort((a, b) => a.position - b.position)
          .map((lesson) => ({ lesson, sectionTitle: section.title })),
      );
  }, [state]);

  const completedSet = useMemo(
    () => new Set(state?.completedLessonIds ?? []),
    [state?.completedLessonIds],
  );

  const activeIndex = useMemo(() => {
    if (flatLessons.length === 0) return -1;
    if (selectedLessonId) {
      const idx = flatLessons.findIndex((item) => item.lesson.id === selectedLessonId);
      if (idx !== -1) return idx;
    }
    const firstIncomplete = flatLessons.findIndex((item) => !completedSet.has(item.lesson.id));
    return firstIncomplete !== -1 ? firstIncomplete : 0;
  }, [flatLessons, selectedLessonId, completedSet]);

  const currentItem = activeIndex >= 0 ? flatLessons[activeIndex] : undefined;
  const prevItem = activeIndex > 0 ? flatLessons[activeIndex - 1] : undefined;
  const nextItem =
    activeIndex >= 0 && activeIndex < flatLessons.length - 1
      ? flatLessons[activeIndex + 1]
      : undefined;

  if (!user) return null;

  if (!useFixtures && learningQuery.isLoading) {
    return (
      <div className="min-h-screen bg-background p-xl max-w-6xl mx-auto">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (!useFixtures && learningQuery.isError) {
    return (
      <div className="min-h-screen bg-background p-xl max-w-4xl mx-auto flex flex-col gap-md">
        <Link
          href="/student"
          className="inline-flex items-center gap-xs font-label text-label-md text-muted-stone hover:text-on-surface"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to dashboard</span>
        </Link>
        <ErrorBanner
          error={learningQuery.error}
          title="Unable to load course classroom"
          onRetry={() => void learningQuery.refetch()}
          onEnableDevFixtures={() => setUseFixtures(true)}
        />
      </div>
    );
  }

  if (!state) return null;

  const { course, enrollment, quizzes } = state;
  const progressPct = enrollment ? Math.round(enrollment.progressPercent) : 0;
  const completedCount = enrollment ? enrollment.completedLessons : completedSet.size;
  const totalCount = enrollment ? enrollment.totalLessons : flatLessons.length;
  const isOwnerPreview = !enrollment && user.id === course.instructorId;

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      {/* Compact Course Header (Stitch Screen 12) */}
      <header className="sticky top-0 z-30 bg-surface border-b border-border-muted px-md sm:px-lg h-14 flex items-center justify-between gap-md">
        <div className="flex items-center gap-sm min-w-0">
          <Link
            href={user.role === 'INSTRUCTOR' ? `/instructor/courses/${course.id}/edit` : '/student'}
            className="inline-flex items-center gap-xs font-label text-label-md text-muted-stone hover:text-on-surface shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{isOwnerPreview ? 'Back to editor' : 'Dashboard'}</span>
          </Link>
          <span className="text-border-muted hidden sm:inline">|</span>
          <span className="font-headline text-title-md text-on-surface truncate hidden sm:inline">
            {course.title}
          </span>
        </div>

        <div className="flex items-center gap-md shrink-0">
          {enrollment ? (
            <>
              <span className="font-label text-label-sm text-muted-stone tabular-nums">
                {completedCount} / {totalCount} lessons completed
              </span>
              <div className="w-24 h-1.5 rounded-full bg-sage overflow-hidden hidden sm:block">
                <div
                  className="h-full bg-primary rounded-full"
                  style={{ width: `${Math.min(100, progressPct)}%` }}
                />
              </div>
            </>
          ) : isOwnerPreview ? (
            <Badge variant="status">Instructor preview</Badge>
          ) : null}
        </div>
      </header>

      {useFixtures ? (
        <div className="px-md sm:px-lg pt-md">
          <DevFixtureNotice onDisable={() => setUseFixtures(false)} />
        </div>
      ) : null}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        {/* Main Lesson Stage & Details */}
        <main className="lg:col-span-8 xl:col-span-9 flex flex-col">
          {currentItem ? (
            <>
              {currentItem.lesson.kind === 'VIDEO' ? (
                <div className="bg-stage text-on-stage w-full">
                  <div className="max-w-5xl mx-auto">
                    {currentItem.lesson.mediaAssetId && !useFixtures ? (
                      <HlsVideoPlayer
                        assetId={currentItem.lesson.mediaAssetId}
                        title={currentItem.lesson.title}
                        userId={user.id}
                      />
                    ) : (
                      <div className="aspect-video w-full bg-stage flex flex-col items-center justify-center gap-sm p-lg text-center">
                        <PlayCircle className="w-10 h-10 text-sage" aria-hidden="true" />
                        <p className="font-body text-body-md text-on-stage-surface">
                          {currentItem.lesson.mediaAssetId
                            ? 'Video playback is disabled in fixture preview.'
                            : 'This video lesson does not have a processed media asset attached yet.'}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="bg-surface border-b border-border-muted">
                  <div className="max-w-4xl mx-auto px-md sm:px-lg lg:px-xl py-xl flex flex-col gap-md">
                    <Badge variant="neutral" className="w-fit">
                      Reading lesson
                    </Badge>
                    <div className="prose max-w-prose font-body text-body-lg text-on-surface whitespace-pre-wrap leading-relaxed">
                      {currentItem.lesson.body || 'No reading content has been added to this lesson yet.'}
                    </div>
                  </div>
                </div>
              )}

              {/* Lesson Metadata & Controls */}
              <div className="max-w-5xl w-full mx-auto px-md sm:px-lg lg:px-xl py-lg flex flex-col gap-lg">
                {actionError ? <ErrorBanner error={actionError} title="Action failed" /> : null}

                {issuedCert ? (
                  <SuccessBanner
                    message={`Certificate issued (${issuedCert.verificationCode}). View it in your Certificates section.`}
                  />
                ) : null}

                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-md border-b border-border-muted pb-lg">
                  <div className="flex flex-col gap-xs">
                    <span className="font-label text-label-sm text-muted-stone">
                      {currentItem.sectionTitle}
                    </span>
                    <h1 className="font-headline text-headline-md text-on-background">
                      {currentItem.lesson.title}
                    </h1>
                  </div>
                  {enrollment ? (
                    completedSet.has(currentItem.lesson.id) ? (
                      <Badge variant="success" className="px-md py-sm">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>Completed</span>
                      </Badge>
                    ) : (
                      <Button
                        disabled={markCompleteMutation.isPending || useFixtures}
                        onClick={() => markCompleteMutation.mutate(currentItem.lesson.id)}
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {markCompleteMutation.isPending ? 'Saving...' : 'Mark as complete'}
                        </span>
                      </Button>
                    )
                  ) : null}
                </div>

                {currentItem.lesson.kind === 'VIDEO' && currentItem.lesson.body ? (
                  <p className="font-body text-body-md text-muted-stone max-w-prose whitespace-pre-wrap">
                    {currentItem.lesson.body}
                  </p>
                ) : null}

                <div className="flex items-center justify-between pt-md border-t border-border-muted">
                  {prevItem ? (
                    <Button
                      variant="secondary"
                      onClick={() => setSelectedLessonId(prevItem.lesson.id)}
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Previous lesson</span>
                    </Button>
                  ) : (
                    <div />
                  )}
                  {nextItem ? (
                    <Button
                      variant="secondary"
                      onClick={() => setSelectedLessonId(nextItem.lesson.id)}
                    >
                      <span>Next: {nextItem.lesson.title}</span>
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>

                {/* Certificate Eligibility Callout */}
                {enrollment ? (
                  <div className="bg-surface rounded-md border border-border-muted p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md">
                    <div className="flex items-start gap-md">
                      <Award className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="flex flex-col gap-xs">
                        <h2 className="font-headline text-title-md text-on-surface">
                          Course completion certificate
                        </h2>
                        <p className="font-body text-body-md text-muted-stone tabular-nums">
                          {enrollment.certificateEligible
                            ? 'All required lessons and quizzes are complete. You can claim your PDF certificate now.'
                            : `Complete ${enrollment.totalLessons - enrollment.completedLessons} remaining lessons and pass ${enrollment.totalRequiredQuizzes - enrollment.passedRequiredQuizzes} required quizzes to unlock your certificate.`}
                        </p>
                      </div>
                    </div>
                    {issuedCert ? (
                      <Link
                        href={`/student/certificates/${issuedCert.id}`}
                        className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-md shrink-0"
                      >
                        View certificate
                      </Link>
                    ) : (
                      <Button
                        disabled={
                          !enrollment.certificateEligible ||
                          issueCertificateMutation.isPending ||
                          useFixtures
                        }
                        onClick={() => issueCertificateMutation.mutate()}
                        className="shrink-0"
                      >
                        {issueCertificateMutation.isPending
                          ? 'Issuing...'
                          : 'Claim certificate'}
                      </Button>
                    )}
                  </div>
                ) : null}

                {/* Upcoming Live Classes */}
                {liveClasses.length > 0 ? (
                  <section className="flex flex-col gap-sm pt-sm">
                    <h2 className="font-headline text-headline-sm text-on-background">
                      Course live classes
                    </h2>
                    <div className="bg-surface rounded-md border border-border-muted divide-y divide-border-muted">
                      {liveClasses.map((lc) => (
                        <div
                          key={lc.id}
                          className="p-md flex flex-col sm:flex-row sm:items-center justify-between gap-sm"
                        >
                          <div className="flex items-center gap-sm">
                            <Video className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                            <div className="flex flex-col">
                              <span className="font-title text-title-md text-on-surface">
                                {lc.title}
                              </span>
                              <span className="font-label text-label-sm text-muted-stone tabular-nums">
                                {formatUtcDateTime(lc.startsAt)} · {lc.status}
                              </span>
                            </div>
                          </div>
                          {lc.status === 'SCHEDULED' ? (
                            <Button
                              size="sm"
                              onClick={() => router.push(`/live/${lc.id}`)}
                            >
                              Join classroom
                            </Button>
                          ) : (
                            <Badge variant="neutral">{lc.status}</Badge>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                ) : null}
              </div>
            </>
          ) : (
            <div className="p-xl">
              <EmptyState
                icon={<FileText className="w-6 h-6" aria-hidden="true" />}
                title="No lessons available yet"
                description="This course does not contain any lessons yet."
              />
            </div>
          )}
        </main>

        {/* Curriculum Sidebar */}
        <aside className="lg:col-span-4 xl:col-span-3 bg-surface border-t lg:border-t-0 lg:border-l border-border-muted flex flex-col">
          <div className="px-md py-md border-b border-border-muted flex items-center justify-between">
            <h2 className="font-headline text-title-md text-on-surface">Course curriculum</h2>
            <span className="font-label text-label-sm text-muted-stone tabular-nums">
              {flatLessons.length} lessons
            </span>
          </div>

          <div className="divide-y divide-border-muted">
            {course.sections
              .slice()
              .sort((a, b) => a.position - b.position)
              .map((section) => {
                const sectionLessons = section.lessons
                  .slice()
                  .sort((a, b) => a.position - b.position);
                const sectionDone = sectionLessons.filter((l) => completedSet.has(l.id)).length;
                const hasCurrent = sectionLessons.some((l) => l.id === currentItem?.lesson.id);

                return (
                  <details key={section.id} open={hasCurrent || section.position === 1} className="group">
                    <summary className="px-md py-sm flex items-center justify-between cursor-pointer list-none hover:bg-background/60">
                      <div className="flex flex-col">
                        <span className="font-label text-label-md text-on-surface">
                          {section.title}
                        </span>
                        <span className="font-label text-label-sm text-muted-stone tabular-nums">
                          {sectionDone} / {sectionLessons.length} completed
                        </span>
                      </div>
                      <ChevronDown
                        className="w-4 h-4 text-muted-stone group-open:rotate-180 transition-transform"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="bg-background/40 divide-y divide-border-muted border-t border-border-muted">
                      {sectionLessons.map((lesson) => {
                        const isCurrent = lesson.id === currentItem?.lesson.id;
                        const isDone = completedSet.has(lesson.id);
                        return (
                          <button
                            key={lesson.id}
                            type="button"
                            onClick={() => setSelectedLessonId(lesson.id)}
                            aria-current={isCurrent ? 'page' : undefined}
                            className={`w-full text-left px-md py-sm flex items-center justify-between gap-sm text-body-md transition-colors duration-state-change ${
                              isCurrent
                                ? 'bg-sage text-on-sage font-medium'
                                : 'text-on-surface hover:bg-sage/30'
                            }`}
                          >
                            <span className="flex items-center gap-sm min-w-0">
                              {isDone ? (
                                <CheckCircle2
                                  className="w-4 h-4 text-success shrink-0"
                                  aria-hidden="true"
                                />
                              ) : lesson.kind === 'VIDEO' ? (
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
                              <span className="truncate">{lesson.title}</span>
                            </span>
                            <span className="font-label text-label-sm text-muted-stone shrink-0">
                              {lesson.kind === 'VIDEO' ? 'Video' : 'Text'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </details>
                );
              })}

            {quizzes.length > 0 ? (
              <div className="p-md flex flex-col gap-xs">
                <span className="font-label text-label-sm text-muted-stone pb-xs">
                  Course quizzes
                </span>
                {quizzes.map((quiz) => (
                  <Link
                    key={quiz.id}
                    href={`/learn/${course.id}/quiz/${quiz.id}`}
                    className="px-sm py-sm rounded border border-border-muted bg-background/40 hover:bg-sage/30 flex items-center justify-between gap-sm"
                  >
                    <span className="flex items-center gap-sm min-w-0">
                      <CheckSquare className="w-4 h-4 text-terracotta shrink-0" aria-hidden="true" />
                      <span className="font-body text-body-md text-on-surface truncate">
                        {quiz.title}
                      </span>
                    </span>
                    <span className="font-label text-label-sm text-muted-stone shrink-0 tabular-nums">
                      {quiz.passPercent}% pass
                    </span>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
