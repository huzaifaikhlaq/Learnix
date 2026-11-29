'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  PlayCircle,
  Plus,
  Trash2,
  Video,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ErrorBanner, LoadingSkeleton, SuccessBanner } from '@/components/shared/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { FormField, Input, Select, Textarea } from '@/components/ui/input';
import { VideoUploader } from '@/features/media/video-uploader';
import { CourseQuizzesPanel } from '@/features/quizzes/quiz-builder';
import { apiFetch } from '@/lib/api/client';
import { queryKeys } from '@/lib/query/keys';
import { useAuth } from '@/providers/auth-provider';
import type { Course, CourseDetail, Lesson, Section } from '@/types/api';

type WorkspaceTab = 'details' | 'curriculum' | 'quizzes';

export function CourseEditorView({ courseId }: { courseId: string }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [tab, setTab] = useState<WorkspaceTab>('details');
  const [actionError, setActionError] = useState<unknown>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Course metadata form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceUsd, setPriceUsd] = useState('0');
  const [thumbnailUrl, setThumbnailUrl] = useState('');

  // Curriculum modal/editor states
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [addingSection, setAddingSection] = useState(false);
  const [newLessonSectionId, setNewLessonSectionId] = useState<string | null>(null);
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonKind, setNewLessonKind] = useState<'VIDEO' | 'TEXT'>('VIDEO');
  const [newLessonBody, setNewLessonBody] = useState('');
  const [newLessonRequired, setNewLessonRequired] = useState(true);

  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [editLessonTitle, setEditLessonTitle] = useState('');
  const [editLessonBody, setEditLessonBody] = useState('');
  const [editLessonRequired, setEditLessonRequired] = useState(true);

  const courseQuery = useQuery({
    queryKey: queryKeys.instructor.courseDetail(user?.id ?? 'anon', courseId),
    queryFn: () => apiFetch<CourseDetail>(`/api/v1/courses/${courseId}`),
    enabled: Boolean(user),
  });

  useEffect(() => {
    const c = courseQuery.data;
    if (!c) return;
    setTitle(c.title);
    setDescription(c.description);
    setPriceUsd((c.priceCents / 100).toFixed(2));
    setThumbnailUrl(c.thumbnailUrl ?? '');
  }, [courseQuery.data]);

  const invalidateCourse = async () => {
    if (!user) return;
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: queryKeys.instructor.courseDetail(user.id, courseId),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.instructor.courses(user.id),
      }),
    ]);
  };

  const updateCourseMutation = useMutation({
    mutationFn: () =>
      apiFetch<Course>(`/api/v1/courses/${courseId}`, {
        method: 'PATCH',
        body: {
          title: title.trim(),
          description: description.trim(),
          priceCents: Math.max(0, Math.round(Number(priceUsd || '0') * 100)),
          thumbnailUrl: thumbnailUrl.trim() ? thumbnailUrl.trim() : null,
        },
      }),
    onSuccess: async () => {
      setActionError(null);
      setSuccessMsg('Course details saved.');
      await invalidateCourse();
    },
    onError: (err) => setActionError(err),
  });

  const publishMutation = useMutation({
    mutationFn: () =>
      apiFetch<Course>(`/api/v1/courses/${courseId}/publish`, {
        method: 'POST',
        body: {},
      }),
    onSuccess: async () => {
      setActionError(null);
      setSuccessMsg('Course published and visible in catalog.');
      await invalidateCourse();
    },
    onError: (err) => setActionError(err),
  });

  const addSectionMutation = useMutation({
    mutationFn: (payload: { title: string; position: number }) =>
      apiFetch<Section>(`/api/v1/courses/${courseId}/sections`, {
        method: 'POST',
        body: payload,
      }),
    onSuccess: async () => {
      setActionError(null);
      setNewSectionTitle('');
      setAddingSection(false);
      await invalidateCourse();
    },
    onError: (err) => setActionError(err),
  });

  const deleteSectionMutation = useMutation({
    mutationFn: (sectionId: string) =>
      apiFetch<void>(`/api/v1/sections/${sectionId}`, { method: 'DELETE' }),
    onSuccess: async () => {
      setActionError(null);
      await invalidateCourse();
    },
    onError: (err) => setActionError(err),
  });

  const addLessonMutation = useMutation({
    mutationFn: (payload: {
      sectionId: string;
      title: string;
      position: number;
      kind: 'VIDEO' | 'TEXT';
      body?: string;
      required: boolean;
    }) =>
      apiFetch<Lesson>(`/api/v1/sections/${payload.sectionId}/lessons`, {
        method: 'POST',
        body: {
          title: payload.title,
          position: payload.position,
          kind: payload.kind,
          ...(payload.body ? { body: payload.body } : {}),
          required: payload.required,
        },
      }),
    onSuccess: async () => {
      setActionError(null);
      setNewLessonSectionId(null);
      setNewLessonTitle('');
      setNewLessonBody('');
      await invalidateCourse();
    },
    onError: (err) => setActionError(err),
  });

  const updateLessonMutation = useMutation({
    mutationFn: (payload: {
      lessonId: string;
      title?: string;
      body?: string;
      required?: boolean;
      mediaAssetId?: string;
    }) =>
      apiFetch<Lesson>(`/api/v1/lessons/${payload.lessonId}`, {
        method: 'PATCH',
        body: {
          ...(payload.title !== undefined ? { title: payload.title } : {}),
          ...(payload.body !== undefined ? { body: payload.body } : {}),
          ...(payload.required !== undefined ? { required: payload.required } : {}),
          ...(payload.mediaAssetId !== undefined ? { mediaAssetId: payload.mediaAssetId } : {}),
        },
      }),
    onSuccess: async (updated) => {
      setActionError(null);
      setSuccessMsg('Lesson saved.');
      setEditingLesson(updated);
      await invalidateCourse();
    },
    onError: (err) => setActionError(err),
  });

  const deleteLessonMutation = useMutation({
    mutationFn: (lessonId: string) =>
      apiFetch<void>(`/api/v1/lessons/${lessonId}`, { method: 'DELETE' }),
    onSuccess: async () => {
      setActionError(null);
      await invalidateCourse();
    },
    onError: (err) => setActionError(err),
  });

  if (!user) return null;

  if (courseQuery.isLoading) {
    return (
      <div className="min-h-screen bg-background p-xl max-w-5xl mx-auto">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (courseQuery.isError) {
    return (
      <div className="min-h-screen bg-background p-xl max-w-4xl mx-auto flex flex-col gap-md">
        <Link
          href="/instructor/courses"
          className="inline-flex items-center gap-xs font-label text-label-md text-muted-stone hover:text-on-surface"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>My courses</span>
        </Link>
        <ErrorBanner
          error={courseQuery.error}
          title="Unable to load course workspace"
          onRetry={() => void courseQuery.refetch()}
        />
      </div>
    );
  }

  const course = courseQuery.data;
  if (!course) return null;

  const sortedSections = course.sections.slice().sort((a, b) => a.position - b.position);

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      {/* Course Workspace Header (Stitch Screen 29) */}
      <header className="sticky top-0 z-20 bg-surface border-b border-border-muted">
        <div className="max-w-7xl mx-auto px-md sm:px-lg lg:px-xl h-16 flex items-center justify-between gap-md">
          <div className="flex items-center gap-sm min-w-0">
            <Link
              href="/instructor/courses"
              className="inline-flex items-center gap-xs font-label text-label-md text-muted-stone hover:text-on-surface shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>My courses</span>
            </Link>
            <span className="text-border-muted">/</span>
            <h1 className="font-headline text-title-lg text-on-surface truncate">{course.title}</h1>
            <Badge variant={course.status === 'PUBLISHED' ? 'success' : 'neutral'}>
              {course.status}
            </Badge>
          </div>

          <div className="flex items-center gap-sm shrink-0">
            <Link
              href={`/learn/${course.id}`}
              className="hidden sm:inline-flex items-center gap-xs px-md py-sm min-h-[40px] rounded bg-surface border border-border-muted text-on-surface hover:bg-background font-label text-label-md"
            >
              Preview
            </Link>
            {course.status === 'DRAFT' ? (
              <Button
                disabled={publishMutation.isPending}
                onClick={() => publishMutation.mutate()}
              >
                {publishMutation.isPending ? 'Publishing...' : 'Publish course'}
              </Button>
            ) : null}
          </div>
        </div>

        <nav
          aria-label="Course management sections"
          className="max-w-7xl mx-auto px-md sm:px-lg lg:px-xl flex items-center gap-lg overflow-x-auto border-t border-border-muted"
        >
          {(
            [
              { id: 'details', label: 'Course details' },
              { id: 'curriculum', label: 'Curriculum' },
              { id: 'quizzes', label: 'Quizzes' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setSuccessMsg(null);
              }}
              aria-current={tab === item.id ? 'page' : undefined}
              className={`py-sm border-b-2 font-label text-label-md whitespace-nowrap transition-colors duration-state-change ${
                tab === item.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-stone hover:text-on-surface'
              }`}
            >
              {item.label}
            </button>
          ))}
          <Link
            href={`/instructor/classes?courseId=${course.id}`}
            className="py-sm border-b-2 border-transparent font-label text-label-md text-muted-stone hover:text-on-surface whitespace-nowrap inline-flex items-center gap-xs"
          >
            <Video className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Live classes</span>
          </Link>
        </nav>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-md sm:px-lg lg:px-xl py-xl flex flex-col gap-lg">
        {actionError ? <ErrorBanner error={actionError} title="Action failed" /> : null}
        {successMsg ? <SuccessBanner message={successMsg} /> : null}

        {tab === 'details' ? (
          <section className="bg-surface rounded-md border border-border-muted p-lg flex flex-col gap-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-on-surface">Basic details</h2>
              <Button
                disabled={updateCourseMutation.isPending}
                onClick={() => updateCourseMutation.mutate()}
              >
                {updateCourseMutation.isPending ? 'Saving...' : 'Save changes'}
              </Button>
            </div>

            <FormField label="Course title" htmlFor="edit-title">
              <Input
                id="edit-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </FormField>

            <FormField label="Description" htmlFor="edit-desc">
              <Textarea
                id="edit-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <FormField label="Price (USD)" htmlFor="edit-price">
                <Input
                  id="edit-price"
                  type="number"
                  step="0.01"
                  min="0"
                  value={priceUsd}
                  onChange={(e) => setPriceUsd(e.target.value)}
                />
              </FormField>
              <FormField label="Thumbnail URL (optional)" htmlFor="edit-thumb">
                <Input
                  id="edit-thumb"
                  type="url"
                  value={thumbnailUrl}
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                />
              </FormField>
            </div>
          </section>
        ) : null}

        {tab === 'curriculum' ? (
          <div className="flex flex-col gap-lg">
            {editingLesson ? (
              <section className="bg-surface rounded-lg border border-border-muted p-xl flex flex-col gap-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-sm">
                    <button
                      type="button"
                      onClick={() => setEditingLesson(null)}
                      className="inline-flex items-center gap-xs font-label text-label-md text-muted-stone hover:text-on-surface"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Back to curriculum</span>
                    </button>
                  </div>
                  <Button
                    disabled={updateLessonMutation.isPending}
                    onClick={() =>
                      updateLessonMutation.mutate({
                        lessonId: editingLesson.id,
                        title: editLessonTitle.trim(),
                        body: editLessonBody,
                        required: editLessonRequired,
                      })
                    }
                  >
                    {updateLessonMutation.isPending ? 'Saving...' : 'Save lesson'}
                  </Button>
                </div>

                <h2 className="font-headline text-headline-md text-on-surface">
                  Edit {editingLesson.kind === 'VIDEO' ? 'video' : 'text'} lesson
                </h2>

                <FormField label="Lesson title" htmlFor="edit-lesson-title">
                  <Input
                    id="edit-lesson-title"
                    value={editLessonTitle}
                    onChange={(e) => setEditLessonTitle(e.target.value)}
                  />
                </FormField>

                <FormField
                  label={editingLesson.kind === 'VIDEO' ? 'Lesson notes (optional)' : 'Lesson text content'}
                  htmlFor="edit-lesson-body"
                >
                  <Textarea
                    id="edit-lesson-body"
                    rows={5}
                    value={editLessonBody}
                    onChange={(e) => setEditLessonBody(e.target.value)}
                  />
                </FormField>

                <label className="flex items-center gap-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editLessonRequired}
                    onChange={(e) => setEditLessonRequired(e.target.checked)}
                    className="rounded border-border-muted text-primary focus:ring-primary"
                  />
                  <span className="font-label text-label-md text-on-surface">
                    Required for course completion
                  </span>
                </label>

                {editingLesson.kind === 'VIDEO' ? (
                  <VideoUploader
                    lessonId={editingLesson.id}
                    currentAssetId={editingLesson.mediaAssetId}
                    userId={user.id}
                    onAssetReadyAttached={async (assetId) => {
                      await updateLessonMutation.mutateAsync({
                        lessonId: editingLesson.id,
                        mediaAssetId: assetId,
                      });
                    }}
                  />
                ) : null}
              </section>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="font-headline text-headline-md text-on-background">
                    Curriculum structure
                  </h2>
                  <Button variant="secondary" onClick={() => setAddingSection(true)}>
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Add section</span>
                  </Button>
                </div>

                {sortedSections.length === 0 ? (
                  <div className="bg-surface rounded-md border border-border-muted p-xl text-center">
                    <p className="font-body text-body-md text-muted-stone">
                      No sections yet. Click &ldquo;Add section&rdquo; to structure your course.
                    </p>
                  </div>
                ) : (
                  sortedSections.map((section) => {
                    const lessons = section.lessons
                      .slice()
                      .sort((a, b) => a.position - b.position);
                    return (
                      <section
                        key={section.id}
                        className="bg-surface rounded-md border border-border-muted overflow-hidden"
                      >
                        <div className="px-lg py-md bg-background/60 border-b border-border-muted flex flex-wrap items-center justify-between gap-md">
                          <h3 className="font-headline text-title-md text-on-surface">
                            {section.title}
                          </h3>
                          <div className="flex items-center gap-sm">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setNewLessonSectionId(section.id);
                                setNewLessonTitle('');
                                setNewLessonKind('VIDEO');
                                setNewLessonBody('');
                                setNewLessonRequired(true);
                              }}
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Add lesson</span>
                            </Button>
                            {lessons.length === 0 ? (
                              <button
                                type="button"
                                aria-label="Delete empty section"
                                onClick={() => deleteSectionMutation.mutate(section.id)}
                                className="p-xs text-muted-stone hover:text-error"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>
                        </div>

                        {lessons.length === 0 ? (
                          <div className="px-lg py-md text-body-md text-muted-stone">
                            No lessons in this section yet.
                          </div>
                        ) : (
                          <div className="divide-y divide-border-muted">
                            {lessons.map((lesson) => (
                              <div
                                key={lesson.id}
                                className="px-lg py-sm flex items-center justify-between gap-md"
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
                                  {lesson.kind === 'VIDEO' && lesson.mediaAssetId ? (
                                    <Badge variant="success">
                                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                      <span>Asset attached</span>
                                    </Badge>
                                  ) : lesson.kind === 'VIDEO' ? (
                                    <Badge variant="warning">Needs video</Badge>
                                  ) : (
                                    <Badge variant="neutral">Text</Badge>
                                  )}
                                </div>
                                <div className="flex items-center gap-sm shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingLesson(lesson);
                                      setEditLessonTitle(lesson.title);
                                      setEditLessonBody(lesson.body ?? '');
                                      setEditLessonRequired(lesson.required);
                                      setSuccessMsg(null);
                                    }}
                                    className="font-label text-label-sm text-primary hover:text-primary-hover"
                                  >
                                    Edit
                                  </button>
                                  {course.status === 'DRAFT' ? (
                                    <button
                                      type="button"
                                      onClick={() => deleteLessonMutation.mutate(lesson.id)}
                                      className="font-label text-label-sm text-error hover:text-error/80"
                                    >
                                      Delete
                                    </button>
                                  ) : null}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    );
                  })
                )}
              </>
            )}
          </div>
        ) : null}

        {tab === 'quizzes' ? <CourseQuizzesPanel courseId={course.id} userId={user.id} /> : null}
      </main>

      {/* Add Section Dialog */}
      <Dialog
        open={addingSection}
        onClose={() => setAddingSection(false)}
        title="Add course section"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newSectionTitle.trim()) return;
            addSectionMutation.mutate({
              title: newSectionTitle.trim(),
              position: sortedSections.length + 1,
            });
          }}
          className="flex flex-col gap-md"
        >
          <FormField label="Section title" htmlFor="new-section-title">
            <Input
              id="new-section-title"
              value={newSectionTitle}
              onChange={(e) => setNewSectionTitle(e.target.value)}
              placeholder="Section 1: Foundations"
              required
            />
          </FormField>
          <div className="flex justify-end gap-sm">
            <Button variant="secondary" onClick={() => setAddingSection(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={addSectionMutation.isPending}>
              {addSectionMutation.isPending ? 'Adding...' : 'Add section'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Add Lesson Dialog */}
      <Dialog
        open={Boolean(newLessonSectionId)}
        onClose={() => setNewLessonSectionId(null)}
        title="Add lesson"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newLessonSectionId || !newLessonTitle.trim()) return;
            const sec = sortedSections.find((s) => s.id === newLessonSectionId);
            const nextPos = (sec?.lessons.length ?? 0) + 1;
            addLessonMutation.mutate({
              sectionId: newLessonSectionId,
              title: newLessonTitle.trim(),
              position: nextPos,
              kind: newLessonKind,
              ...(newLessonBody.trim() ? { body: newLessonBody.trim() } : {}),
              required: newLessonRequired,
            });
          }}
          className="flex flex-col gap-md"
        >
          <FormField label="Lesson title" htmlFor="new-lesson-title">
            <Input
              id="new-lesson-title"
              value={newLessonTitle}
              onChange={(e) => setNewLessonTitle(e.target.value)}
              placeholder="1.1 Document structure"
              required
            />
          </FormField>

          <FormField label="Lesson kind" htmlFor="new-lesson-kind">
            <Select
              id="new-lesson-kind"
              value={newLessonKind}
              onChange={(e) => setNewLessonKind(e.target.value as 'VIDEO' | 'TEXT')}
            >
              <option value="VIDEO">Video lesson (MP4 upload)</option>
              <option value="TEXT">Text / Reading lesson</option>
            </Select>
          </FormField>

          <FormField
            label={newLessonKind === 'TEXT' ? 'Reading content' : 'Notes (optional)'}
            htmlFor="new-lesson-body"
          >
            <Textarea
              id="new-lesson-body"
              rows={4}
              value={newLessonBody}
              onChange={(e) => setNewLessonBody(e.target.value)}
            />
          </FormField>

          <label className="flex items-center gap-sm cursor-pointer">
            <input
              type="checkbox"
              checked={newLessonRequired}
              onChange={(e) => setNewLessonRequired(e.target.checked)}
              className="rounded border-border-muted text-primary focus:ring-primary"
            />
            <span className="font-label text-label-md text-on-surface">
              Required for completion certificate
            </span>
          </label>

          <div className="flex justify-end gap-sm">
            <Button variant="secondary" onClick={() => setNewLessonSectionId(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={addLessonMutation.isPending}>
              {addLessonMutation.isPending ? 'Adding...' : 'Create lesson'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
