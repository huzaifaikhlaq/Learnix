'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckSquare, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ErrorBanner, LoadingSkeleton, SuccessBanner } from '@/components/shared/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FormField, Input } from '@/components/ui/input';
import { apiFetch } from '@/lib/api/client';
import { queryKeys } from '@/lib/query/keys';
import type { QuizAuthor, QuizSummary, QuizWriteInput } from '@/types/api';

type QuestionDraft = {
  text: string;
  points: number;
  options: Array<{ text: string; isCorrect: boolean }>;
};

function emptyQuestion(): QuestionDraft {
  return {
    text: '',
    points: 10,
    options: [
      { text: '', isCorrect: true },
      { text: '', isCorrect: false },
    ],
  };
}

export function CourseQuizzesPanel({
  courseId,
  userId,
}: {
  courseId: string;
  userId: string;
}) {
  const queryClient = useQueryClient();
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [showBuilder, setShowBuilder] = useState(false);
  const [title, setTitle] = useState('');
  const [passPercent, setPassPercent] = useState(70);
  const [required, setRequired] = useState(true);
  const [questions, setQuestions] = useState<QuestionDraft[]>([emptyQuestion()]);
  const [formError, setFormError] = useState<unknown>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const quizzesQuery = useQuery({
    queryKey: queryKeys.instructor.quizzes(userId, courseId),
    queryFn: () => apiFetch<QuizSummary[]>(`/api/v1/courses/${courseId}/quizzes`),
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: QuizWriteInput) => {
      if (editingQuizId) {
        return apiFetch<QuizAuthor>(`/api/v1/quizzes/${editingQuizId}`, {
          method: 'PUT',
          body: payload,
        });
      }
      return apiFetch<QuizAuthor>(`/api/v1/courses/${courseId}/quizzes`, {
        method: 'POST',
        body: payload,
      });
    },
    onSuccess: async () => {
      setFormError(null);
      setSuccessMsg(editingQuizId ? 'Quiz updated.' : 'Quiz created.');
      setShowBuilder(false);
      setEditingQuizId(null);
      await queryClient.invalidateQueries({
        queryKey: queryKeys.instructor.quizzes(userId, courseId),
      });
    },
    onError: (err) => setFormError(err),
  });

  const openNewQuiz = () => {
    setEditingQuizId(null);
    setTitle('');
    setPassPercent(70);
    setRequired(true);
    setQuestions([emptyQuestion()]);
    setFormError(null);
    setSuccessMsg(null);
    setShowBuilder(true);
  };

  const openEditQuiz = async (quizId: string) => {
    setFormError(null);
    setSuccessMsg(null);
    try {
      const full = await apiFetch<QuizAuthor>(`/api/v1/quizzes/${quizId}`);
      setEditingQuizId(full.id);
      setTitle(full.title);
      setPassPercent(full.passPercent);
      setRequired(full.required);
      setQuestions(
        full.questions
          .slice()
          .sort((a, b) => a.position - b.position)
          .map((q) => ({
            text: q.text,
            points: q.points,
            options: q.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect })),
          })),
      );
      setShowBuilder(true);
    } catch (err) {
      setFormError(err);
    }
  };

  const handleSave = () => {
    setFormError(null);
    if (!title.trim()) {
      setFormError(new Error('Quiz title is required.'));
      return;
    }
    if (questions.length === 0) {
      setFormError(new Error('Add at least one question.'));
      return;
    }
    for (let i = 0; i < questions.length; i += 1) {
      const q = questions[i]!;
      if (!q.text.trim()) {
        setFormError(new Error(`Question ${i + 1} text is required.`));
        return;
      }
      if (q.options.length < 2 || q.options.some((o) => !o.text.trim())) {
        setFormError(new Error(`Question ${i + 1} needs at least two non-empty options.`));
        return;
      }
      if (q.options.filter((o) => o.isCorrect).length !== 1) {
        setFormError(new Error(`Question ${i + 1} must have exactly one correct option.`));
        return;
      }
    }

    saveMutation.mutate({
      title: title.trim(),
      passPercent,
      required,
      questions: questions.map((q, idx) => ({
        text: q.text.trim(),
        position: idx + 1,
        points: Math.max(1, Math.round(q.points)),
        options: q.options.map((o) => ({
          text: o.text.trim(),
          isCorrect: o.isCorrect,
        })),
      })),
    });
  };

  if (quizzesQuery.isLoading) {
    return <LoadingSkeleton rows={2} />;
  }

  if (quizzesQuery.isError) {
    return (
      <ErrorBanner
        error={quizzesQuery.error}
        title="Unable to load course quizzes"
        onRetry={() => void quizzesQuery.refetch()}
      />
    );
  }

  const quizzes = quizzesQuery.data ?? [];

  if (showBuilder) {
    return (
      <div className="flex flex-col gap-lg">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-md text-on-background">
            {editingQuizId ? 'Edit quiz' : 'Create quiz'}
          </h2>
          <div className="flex items-center gap-sm">
            <Button variant="secondary" onClick={() => setShowBuilder(false)}>
              Cancel
            </Button>
            <Button disabled={saveMutation.isPending} onClick={handleSave}>
              {saveMutation.isPending ? 'Saving...' : 'Save quiz'}
            </Button>
          </div>
        </div>

        {formError ? <ErrorBanner error={formError} title="Unable to save quiz" /> : null}

        <section className="bg-surface rounded-lg border border-border-muted p-lg flex flex-col gap-md">
          <FormField label="Quiz title" htmlFor="quiz-title">
            <Input
              id="quiz-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Module 1 Quiz: Semantic Markup"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md items-center">
            <FormField label="Pass percentage (%)" htmlFor="quiz-pass">
              <Input
                id="quiz-pass"
                type="number"
                min={0}
                max={100}
                value={passPercent}
                onChange={(e) => setPassPercent(Number(e.target.value))}
              />
            </FormField>

            <label className="flex items-center gap-sm pt-md cursor-pointer">
              <input
                type="checkbox"
                checked={required}
                onChange={(e) => setRequired(e.target.checked)}
                className="rounded border-border-muted text-primary focus:ring-primary"
              />
              <span className="font-label text-label-md text-on-surface">
                Required for completion certificate
              </span>
            </label>
          </div>
        </section>

        {questions.map((question, qIdx) => (
          <section
            key={qIdx}
            className="bg-surface rounded-lg border border-border-muted p-lg flex flex-col gap-md"
          >
            <div className="flex items-center justify-between border-b border-border-muted pb-sm">
              <h3 className="font-headline text-title-md text-on-surface tabular-nums">
                Question {qIdx + 1}
              </h3>
              {questions.length > 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setQuestions((prev) => prev.filter((_, idx) => idx !== qIdx))
                  }
                  className="font-label text-label-sm text-error hover:text-error/80"
                >
                  Remove question
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-md">
              <div className="sm:col-span-3">
                <FormField label="Question text" htmlFor={`q-text-${qIdx}`}>
                  <Input
                    id={`q-text-${qIdx}`}
                    value={question.text}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((item, idx) =>
                          idx === qIdx ? { ...item, text: e.target.value } : item,
                        ),
                      )
                    }
                    placeholder="Enter your multiple-choice question"
                  />
                </FormField>
              </div>
              <FormField label="Points" htmlFor={`q-pts-${qIdx}`}>
                <Input
                  id={`q-pts-${qIdx}`}
                  type="number"
                  min={1}
                  value={question.points}
                  onChange={(e) =>
                    setQuestions((prev) =>
                      prev.map((item, idx) =>
                        idx === qIdx ? { ...item, points: Number(e.target.value) } : item,
                      ),
                    )
                  }
                />
              </FormField>
            </div>

            <div className="flex flex-col gap-sm">
              <span className="font-label text-label-sm text-muted-stone">
                Answer options (select the single correct answer)
              </span>
              {question.options.map((opt, oIdx) => (
                <div
                  key={oIdx}
                  className={`flex items-center gap-sm p-sm rounded ${
                    opt.isCorrect
                      ? 'border-2 border-success bg-success-container/40'
                      : 'border border-border-muted bg-background/40'
                  }`}
                >
                  <input
                    type="radio"
                    name={`q-${qIdx}-correct`}
                    checked={opt.isCorrect}
                    aria-label={`Mark option ${oIdx + 1} as correct`}
                    onChange={() =>
                      setQuestions((prev) =>
                        prev.map((item, idx) =>
                          idx === qIdx
                            ? {
                                ...item,
                                options: item.options.map((o, i) => ({
                                  ...o,
                                  isCorrect: i === oIdx,
                                })),
                              }
                            : item,
                        ),
                      )
                    }
                    className="text-success focus:ring-success"
                  />
                  <input
                    type="text"
                    value={opt.text}
                    placeholder={`Option ${oIdx + 1}`}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((item, idx) =>
                          idx === qIdx
                            ? {
                                ...item,
                                options: item.options.map((o, i) =>
                                  i === oIdx ? { ...o, text: e.target.value } : o,
                                ),
                              }
                            : item,
                        ),
                      )
                    }
                    className="flex-1 bg-transparent border-0 focus:ring-0 focus:outline-none text-body-md text-on-surface"
                  />
                  {opt.isCorrect ? (
                    <span className="font-label text-label-sm text-success px-xs shrink-0">
                      Correct answer
                    </span>
                  ) : null}
                  {question.options.length > 2 ? (
                    <button
                      type="button"
                      aria-label="Remove option"
                      onClick={() =>
                        setQuestions((prev) =>
                          prev.map((item, idx) =>
                            idx === qIdx
                              ? {
                                  ...item,
                                  options: item.options.filter((_, i) => i !== oIdx),
                                }
                              : item,
                          ),
                        )
                      }
                      className="text-muted-stone hover:text-error p-xs"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              ))}

              <div>
                <Button
                  variant="tertiary"
                  size="sm"
                  onClick={() =>
                    setQuestions((prev) =>
                      prev.map((item, idx) =>
                        idx === qIdx
                          ? {
                              ...item,
                              options: [...item.options, { text: '', isCorrect: false }],
                            }
                          : item,
                      ),
                    )
                  }
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add option</span>
                </Button>
              </div>
            </div>
          </section>
        ))}

        <div>
          <Button
            variant="secondary"
            onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add question</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-md">
      <div className="flex items-center justify-between">
        <h2 className="font-headline text-headline-md text-on-background">Course quizzes</h2>
        <Button onClick={openNewQuiz}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add quiz</span>
        </Button>
      </div>

      {successMsg ? <SuccessBanner message={successMsg} /> : null}
      {formError ? <ErrorBanner error={formError} title="Quiz action failed" /> : null}

      {quizzes.length === 0 ? (
        <div className="bg-surface rounded-md border border-border-muted p-xl text-center flex flex-col items-center gap-sm">
          <CheckSquare className="w-7 h-7 text-muted-stone" aria-hidden="true" />
          <p className="font-title text-title-md text-on-surface">No quizzes created yet</p>
          <p className="font-body text-body-md text-muted-stone">
            Add multiple-choice quizzes to verify student comprehension.
          </p>
        </div>
      ) : (
        <div className="bg-surface rounded-md border border-border-muted divide-y divide-border-muted">
          {quizzes.map((quiz) => (
            <div key={quiz.id} className="p-lg flex items-center justify-between gap-md">
              <div className="flex flex-col gap-xs">
                <div className="flex items-center gap-sm">
                  <span className="font-title text-title-md text-on-surface">{quiz.title}</span>
                  <Badge variant={quiz.required ? 'status' : 'neutral'}>
                    {quiz.required ? 'Required' : 'Optional'}
                  </Badge>
                </div>
                <span className="font-label text-label-sm text-muted-stone tabular-nums">
                  Pass threshold: {quiz.passPercent}%
                </span>
              </div>
              <Button variant="secondary" size="sm" onClick={() => void openEditQuiz(quiz.id)}>
                Edit quiz
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
