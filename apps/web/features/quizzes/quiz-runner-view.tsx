'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  DevFixtureNotice,
  ErrorBanner,
  LoadingSkeleton,
} from '@/components/shared/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api/client';
import { devQuizStudentFixture, isDevFixturesAllowed } from '@/lib/fixtures/dev-fixtures';
import { queryKeys } from '@/lib/query/keys';
import { formatUtcDateTime } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type { QuizAttemptInput, QuizAttemptResult, QuizStudent } from '@/types/api';

export function QuizRunnerView({ courseId, quizId }: { courseId: string; quizId: string }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );
  const [stage, setStage] = useState<'intro' | 'attempt' | 'results'>('intro');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [attemptId, setAttemptId] = useState<string>(() => crypto.randomUUID());
  const [latestResult, setLatestResult] = useState<QuizAttemptResult | null>(null);
  const [submitError, setSubmitError] = useState<unknown>(null);

  const quizQuery = useQuery({
    queryKey: queryKeys.student.quiz(user?.id ?? 'anon', quizId),
    queryFn: () => apiFetch<QuizStudent>(`/api/v1/quizzes/${quizId}`),
    enabled: Boolean(user) && !useFixtures,
  });

  const attemptsQuery = useQuery({
    queryKey: queryKeys.student.quizAttempts(user?.id ?? 'anon', quizId),
    queryFn: () =>
      apiFetch<{ items?: QuizAttemptResult[] } | QuizAttemptResult[]>(
        `/api/v1/quizzes/${quizId}/attempts`,
      ),
    enabled: Boolean(user) && !useFixtures,
  });

  const submitMutation = useMutation({
    mutationFn: (payload: QuizAttemptInput) =>
      apiFetch<QuizAttemptResult>(`/api/v1/quizzes/${quizId}/attempts`, {
        method: 'POST',
        body: payload,
      }),
    onSuccess: async (result) => {
      setSubmitError(null);
      setLatestResult(result);
      setStage('results');
      if (user) {
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: queryKeys.student.quizAttempts(user.id, quizId),
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.student.learning(user.id, courseId),
          }),
        ]);
      }
    },
    onError: (err) => setSubmitError(err),
  });

  const quiz = useFixtures ? devQuizStudentFixture : quizQuery.data;
  const attemptsList: QuizAttemptResult[] = useMemo(() => {
    const data = attemptsQuery.data;
    if (!data) return [];
    return Array.isArray(data) ? data : data.items ?? [];
  }, [attemptsQuery.data]);

  const sortedQuestions = useMemo(
    () => (quiz ? quiz.questions.slice().sort((a, b) => a.position - b.position) : []),
    [quiz],
  );

  if (!user) return null;

  if (!useFixtures && quizQuery.isLoading) {
    return (
      <div className="min-h-screen bg-background p-xl max-w-3xl mx-auto">
        <LoadingSkeleton rows={3} />
      </div>
    );
  }

  if (!useFixtures && quizQuery.isError) {
    return (
      <div className="min-h-screen bg-background p-xl max-w-3xl mx-auto flex flex-col gap-md">
        <Link
          href={`/learn/${courseId}`}
          className="inline-flex items-center gap-xs font-label text-label-md text-muted-stone hover:text-on-surface"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Return to course</span>
        </Link>
        <ErrorBanner
          error={quizQuery.error}
          title="Unable to load quiz"
          onRetry={() => void quizQuery.refetch()}
          onEnableDevFixtures={() => setUseFixtures(true)}
        />
      </div>
    );
  }

  if (!quiz) return null;

  const startNewAttempt = () => {
    setAnswers({});
    setCurrentIdx(0);
    setAttemptId(crypto.randomUUID());
    setSubmitError(null);
    setStage('attempt');
  };

  const handleSubmit = () => {
    if (useFixtures) return;
    const payload: QuizAttemptInput = {
      clientAttemptId: attemptId,
      answers: sortedQuestions
        .map((q) => ({ questionId: q.id, optionId: answers[q.id] ?? '' }))
        .filter((a) => a.optionId !== ''),
    };
    submitMutation.mutate(payload);
  };

  if (stage === 'intro') {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <header className="sticky top-0 z-20 bg-surface border-b border-border-muted px-md sm:px-lg lg:px-xl h-16 flex items-center justify-between">
          <Link
            href={`/learn/${courseId}`}
            className="inline-flex items-center gap-xs font-label text-label-md text-muted-stone hover:text-on-surface"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Return to course</span>
          </Link>
          <span className="font-label text-label-md text-muted-stone">{quiz.title}</span>
        </header>

        <main className="flex-1 max-w-3xl w-full mx-auto px-md sm:px-lg py-2xl flex flex-col gap-xl">
          {useFixtures ? <DevFixtureNotice onDisable={() => setUseFixtures(false)} /> : null}

          <section className="bg-surface rounded-lg border border-border-muted p-xl flex flex-col gap-lg">
            <div className="flex flex-wrap items-center gap-sm">
              <Badge variant={quiz.required ? 'status' : 'neutral'}>
                {quiz.required ? 'Required for certificate' : 'Optional quiz'}
              </Badge>
              <span className="font-label text-label-sm text-muted-stone tabular-nums">
                {sortedQuestions.length}{' '}
                {sortedQuestions.length === 1 ? 'question' : 'questions'} · Pass threshold{' '}
                {quiz.passPercent}%
              </span>
            </div>

            <h1 className="font-headline text-headline-lg text-on-surface">{quiz.title}</h1>
            <p className="font-body text-body-md text-muted-stone">
              Select one option for each multiple-choice question. Your score is graded on the
              server upon submission.
            </p>

            <div>
              <Button onClick={startNewAttempt} disabled={sortedQuestions.length === 0}>
                Start quiz
              </Button>
            </div>
          </section>

          {attemptsList.length > 0 ? (
            <section className="bg-surface rounded-md border border-border-muted overflow-hidden">
              <div className="px-lg py-md border-b border-border-muted">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Previous attempts
                </h2>
              </div>
              <div className="divide-y divide-border-muted">
                {attemptsList.map((attempt) => (
                  <div
                    key={attempt.id}
                    className="px-lg py-md flex items-center justify-between gap-md"
                  >
                    <div className="flex flex-col gap-xs">
                      <span className="font-title text-title-md text-on-surface tabular-nums">
                        {attempt.percent}% ({attempt.scorePoints} / {attempt.maxPoints} pts)
                      </span>
                      <span className="font-label text-label-sm text-muted-stone tabular-nums">
                        Submitted {formatUtcDateTime(attempt.submittedAt)}
                      </span>
                    </div>
                    <Badge variant={attempt.passed ? 'success' : 'error'}>
                      {attempt.passed ? 'Passed' : 'Not passed'}
                    </Badge>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </main>
      </div>
    );
  }

  if (stage === 'results' && latestResult) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <header className="sticky top-0 z-20 bg-surface border-b border-border-muted px-md sm:px-lg lg:px-xl h-16 flex items-center justify-between">
          <Link
            href={`/learn/${courseId}`}
            className="inline-flex items-center gap-xs font-label text-label-md text-muted-stone hover:text-on-surface"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Return to course</span>
          </Link>
          <span className="font-label text-label-md text-muted-stone">{quiz.title}</span>
        </header>

        <main className="flex-1 max-w-3xl w-full mx-auto px-md sm:px-lg py-2xl flex flex-col gap-xl">
          <section className="bg-surface rounded-lg border border-border-muted p-xl flex flex-col sm:flex-row sm:items-center justify-between gap-lg">
            <div className="flex flex-col gap-xs">
              <Badge variant={latestResult.passed ? 'success' : 'error'} className="w-fit">
                {latestResult.passed ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Passed</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Did not pass (requires {quiz.passPercent}%)</span>
                  </>
                )}
              </Badge>
              <h1 className="font-headline text-headline-lg text-on-surface tabular-nums">
                {latestResult.percent}% ({latestResult.scorePoints} of {latestResult.maxPoints}{' '}
                points)
              </h1>
              <p className="font-body text-body-md text-muted-stone tabular-nums">
                Submitted {formatUtcDateTime(latestResult.submittedAt)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-sm shrink-0">
              <Button variant="secondary" onClick={startNewAttempt}>
                Retake quiz
              </Button>
              <Link
                href={`/learn/${courseId}`}
                className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg"
              >
                Return to course
              </Link>
            </div>
          </section>
        </main>
      </div>
    );
  }

  const question = sortedQuestions[currentIdx];
  const answeredCount = sortedQuestions.filter((q) => Boolean(answers[q.id])).length;
  const progressPct =
    sortedQuestions.length > 0 ? Math.round((answeredCount / sortedQuestions.length) * 100) : 0;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Distraction-Free Assessment Header (Stitch Screen 14) */}
      <header className="sticky top-0 z-20 bg-surface border-b border-border-muted px-md sm:px-lg lg:px-xl h-16 flex items-center justify-between gap-md">
        <div className="flex flex-col min-w-0">
          <span className="font-headline text-title-md text-on-surface truncate">{quiz.title}</span>
          <span className="font-label text-label-sm text-muted-stone tabular-nums">
            Question {currentIdx + 1} of {sortedQuestions.length}
          </span>
        </div>
        <div className="flex items-center gap-md shrink-0">
          <div className="hidden sm:flex items-center gap-sm">
            <span className="font-label text-label-sm text-muted-stone tabular-nums">
              {progressPct}%
            </span>
            <div className="w-28 h-1.5 rounded-full bg-sage overflow-hidden">
              <div
                className="h-full bg-primary rounded-full"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
          <Button
            disabled={submitMutation.isPending || answeredCount === 0 || useFixtures}
            onClick={handleSubmit}
          >
            {submitMutation.isPending ? 'Submitting...' : 'Submit quiz'}
          </Button>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-md sm:px-lg py-2xl flex flex-col gap-xl">
        {submitError ? <ErrorBanner error={submitError} title="Unable to submit quiz" /> : null}

        {question ? (
          <section className="bg-surface rounded-lg border border-border-muted p-xl flex flex-col gap-lg">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-muted-stone tabular-nums">
                Question {currentIdx + 1} of {sortedQuestions.length}
              </span>
              <span className="font-label text-label-sm text-muted-stone tabular-nums">
                {question.points} {question.points === 1 ? 'point' : 'points'}
              </span>
            </div>

            <h1 className="font-headline text-headline-md text-on-surface text-balance">
              {question.text}
            </h1>

            <fieldset className="flex flex-col gap-sm">
              <legend className="sr-only">Answer options</legend>
              {question.options.map((opt) => {
                const selected = answers[question.id] === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={`flex items-center gap-md p-md rounded-md cursor-pointer transition-colors duration-state-change ${
                      selected
                        ? 'border-2 border-primary bg-sage/40'
                        : 'border border-border-muted bg-surface hover:bg-background'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`question-${question.id}`}
                      value={opt.id}
                      checked={selected}
                      onChange={() =>
                        setAnswers((prev) => ({
                          ...prev,
                          [question.id]: opt.id,
                        }))
                      }
                      className="text-primary focus:ring-primary"
                    />
                    <span
                      className={`font-body text-body-lg text-on-surface ${
                        selected ? 'font-medium' : ''
                      }`}
                    >
                      {opt.text}
                    </span>
                  </label>
                );
              })}
            </fieldset>

            {/* Question Navigation */}
            <div className="flex items-center justify-between pt-md border-t border-border-muted">
              <Button
                variant="secondary"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span>Previous question</span>
              </Button>
              <Button
                disabled={currentIdx >= sortedQuestions.length - 1}
                onClick={() =>
                  setCurrentIdx((i) => Math.min(sortedQuestions.length - 1, i + 1))
                }
              >
                <span>Next question</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
          </section>
        ) : null}

        {/* Question Map */}
        <nav
          aria-label="Question navigator"
          className="bg-surface rounded-md border border-border-muted p-md flex flex-wrap items-center gap-xs tabular-nums"
        >
          <span className="font-label text-label-sm text-muted-stone mr-sm">Questions:</span>
          {sortedQuestions.map((q, idx) => {
            const isCurrent = idx === currentIdx;
            const isAnswered = Boolean(answers[q.id]);
            return (
              <button
                key={q.id}
                type="button"
                aria-current={isCurrent ? 'step' : undefined}
                onClick={() => setCurrentIdx(idx)}
                className={`w-8 h-8 rounded font-label text-label-sm ${
                  isCurrent
                    ? 'bg-primary text-on-primary'
                    : isAnswered
                      ? 'bg-sage text-on-sage'
                      : 'border border-border-muted bg-surface text-on-surface hover:bg-background'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </nav>
      </main>
    </div>
  );
}
