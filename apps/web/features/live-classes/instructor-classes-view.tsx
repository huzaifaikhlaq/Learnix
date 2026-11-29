'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Video } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import {
  DevFixtureNotice,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  SuccessBanner,
} from '@/components/shared/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { FormField, Input, Select } from '@/components/ui/input';
import { apiFetch } from '@/lib/api/client';
import {
  devCoursesFixture,
  devLiveClassesFixture,
  isDevFixturesAllowed,
} from '@/lib/fixtures/dev-fixtures';
import { queryKeys } from '@/lib/query/keys';
import { formatUtcDateTime } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type { Course, LiveClass, LiveClassCreateInput, Paginated } from '@/types/api';

export function InstructorClassesView() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    searchParams.get('courseId') ?? '',
  );
  const [showSchedule, setShowSchedule] = useState(false);
  const [title, setTitle] = useState('');
  const [startsAtLocal, setStartsAtLocal] = useState('');
  const [endsAtLocal, setEndsAtLocal] = useState('');
  const [actionError, setActionError] = useState<unknown>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const coursesQuery = useQuery({
    queryKey: queryKeys.instructor.courses(user?.id ?? 'anon'),
    queryFn: () => apiFetch<Paginated<Course>>('/api/v1/instructor/courses?page=1&pageSize=100'),
    enabled: Boolean(user) && !useFixtures,
  });

  const courses = useFixtures ? devCoursesFixture : coursesQuery.data?.items ?? [];

  useEffect(() => {
    if (!selectedCourseId && courses[0]) {
      setSelectedCourseId(courses[0].id);
    }
  }, [selectedCourseId, courses]);

  const classesQuery = useQuery({
    queryKey: queryKeys.instructor.liveClasses(user?.id ?? 'anon', selectedCourseId || 'none'),
    queryFn: () => apiFetch<LiveClass[]>(`/api/v1/courses/${selectedCourseId}/live-classes`),
    enabled: Boolean(user) && Boolean(selectedCourseId) && !useFixtures,
  });

  const scheduleMutation = useMutation({
    mutationFn: (payload: LiveClassCreateInput) =>
      apiFetch<LiveClass>(`/api/v1/courses/${selectedCourseId}/live-classes`, {
        method: 'POST',
        body: payload,
      }),
    onSuccess: async () => {
      setActionError(null);
      setSuccessMsg('Live class scheduled.');
      setShowSchedule(false);
      setTitle('');
      if (user && selectedCourseId) {
        await queryClient.invalidateQueries({
          queryKey: queryKeys.instructor.liveClasses(user.id, selectedCourseId),
        });
      }
    },
    onError: (err) => setActionError(err),
  });

  const endClassMutation = useMutation({
    mutationFn: (classId: string) =>
      apiFetch<LiveClass>(`/api/v1/live-classes/${classId}/end`, {
        method: 'POST',
        body: {},
      }),
    onSuccess: async () => {
      setActionError(null);
      setSuccessMsg('Live class marked as ended.');
      if (user && selectedCourseId) {
        await queryClient.invalidateQueries({
          queryKey: queryKeys.instructor.liveClasses(user.id, selectedCourseId),
        });
      }
    },
    onError: (err) => setActionError(err),
  });

  if (!user) return null;

  const classes = useFixtures ? devLiveClassesFixture : classesQuery.data ?? [];
  const upcoming = classes.filter((c) => c.status === 'SCHEDULED');
  const completed = classes.filter((c) => c.status !== 'SCHEDULED');

  return (
    <DashboardShell
      user={user}
      title="Live classes"
      headerAction={
        <Button
          disabled={!selectedCourseId || useFixtures}
          onClick={() => {
            setActionError(null);
            setShowSchedule(true);
          }}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Schedule class</span>
        </Button>
      }
    >
      {useFixtures ? <DevFixtureNotice onDisable={() => setUseFixtures(false)} /> : null}
      {actionError ? <ErrorBanner error={actionError} title="Action failed" /> : null}
      {successMsg ? <SuccessBanner message={successMsg} /> : null}

      {!useFixtures && coursesQuery.isLoading ? (
        <LoadingSkeleton rows={2} />
      ) : !useFixtures && coursesQuery.isError ? (
        <ErrorBanner
          error={coursesQuery.error}
          title="Unable to load instructor courses"
          onRetry={() => void coursesQuery.refetch()}
          onEnableDevFixtures={() => setUseFixtures(true)}
        />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={<Video className="w-6 h-6" aria-hidden="true" />}
          title="Create a course first"
          description="Live classes belong to a course. Create a course before scheduling live sessions."
          action={
            <Link
              href="/instructor/courses/new"
              className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg"
            >
              Create course
            </Link>
          }
        />
      ) : (
        <>
          <div className="max-w-md">
            <FormField label="Select course" htmlFor="select-live-course">
              <Select
                id="select-live-course"
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          {!useFixtures && classesQuery.isLoading ? (
            <LoadingSkeleton rows={2} />
          ) : !useFixtures && classesQuery.isError ? (
            <ErrorBanner
              error={classesQuery.error}
              title="Unable to load live classes"
              onRetry={() => void classesQuery.refetch()}
              onEnableDevFixtures={() => setUseFixtures(true)}
            />
          ) : (
            <div className="flex flex-col gap-xl">
              <section className="flex flex-col gap-md">
                <h2 className="font-headline text-headline-sm text-on-background">
                  Upcoming sessions
                </h2>
                {upcoming.length === 0 ? (
                  <div className="bg-surface rounded-md border border-border-muted p-lg">
                    <p className="font-body text-body-md text-muted-stone">
                      No upcoming live sessions scheduled for this course.
                    </p>
                  </div>
                ) : (
                  <div className="bg-surface rounded-md border border-border-muted divide-y divide-border-muted">
                    {upcoming.map((lc) => (
                      <div
                        key={lc.id}
                        className="p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md"
                      >
                        <div className="flex flex-col gap-xs">
                          <span className="font-label text-label-sm text-muted-stone tabular-nums">
                            {formatUtcDateTime(lc.startsAt)} — {formatUtcDateTime(lc.endsAt)}
                          </span>
                          <h3 className="font-headline text-title-md text-on-surface">{lc.title}</h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-sm shrink-0">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={endClassMutation.isPending || useFixtures}
                            onClick={() => endClassMutation.mutate(lc.id)}
                          >
                            End class
                          </Button>
                          <Link
                            href={`/live/${lc.id}`}
                            className="inline-flex items-center justify-center px-md py-xs min-h-[36px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-md"
                          >
                            Start class
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="flex flex-col gap-md">
                <h2 className="font-headline text-headline-sm text-on-background">
                  Completed &amp; canceled sessions
                </h2>
                {completed.length === 0 ? (
                  <div className="bg-surface rounded-md border border-border-muted p-lg">
                    <p className="font-body text-body-md text-muted-stone">
                      No past live sessions yet.
                    </p>
                  </div>
                ) : (
                  <div className="bg-surface rounded-md border border-border-muted divide-y divide-border-muted">
                    {completed.map((lc) => (
                      <div
                        key={lc.id}
                        className="p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md"
                      >
                        <div className="flex flex-col gap-xs">
                          <span className="font-label text-label-sm text-muted-stone tabular-nums">
                            {formatUtcDateTime(lc.startsAt)}
                          </span>
                          <h3 className="font-title text-title-md text-on-surface">{lc.title}</h3>
                        </div>
                        <Badge variant="neutral">{lc.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}

      <Dialog
        open={showSchedule}
        onClose={() => setShowSchedule(false)}
        title="Schedule live class"
        description="Times are converted to UTC ISO-8601 when sent to Core LMS."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim() || !startsAtLocal || !endsAtLocal) return;
            scheduleMutation.mutate({
              title: title.trim(),
              startsAt: new Date(startsAtLocal).toISOString(),
              endsAt: new Date(endsAtLocal).toISOString(),
            });
          }}
          className="flex flex-col gap-md"
        >
          <FormField label="Session title" htmlFor="lc-title">
            <Input
              id="lc-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Live Workshop: Accessible Grid Systems"
              required
            />
          </FormField>
          <FormField label="Starts at" htmlFor="lc-start">
            <Input
              id="lc-start"
              type="datetime-local"
              value={startsAtLocal}
              onChange={(e) => setStartsAtLocal(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Ends at" htmlFor="lc-end">
            <Input
              id="lc-end"
              type="datetime-local"
              value={endsAtLocal}
              onChange={(e) => setEndsAtLocal(e.target.value)}
              required
            />
          </FormField>
          <div className="flex justify-end gap-sm pt-xs">
            <Button variant="secondary" onClick={() => setShowSchedule(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={scheduleMutation.isPending}>
              {scheduleMutation.isPending ? 'Scheduling...' : 'Schedule class'}
            </Button>
          </div>
        </form>
      </Dialog>
    </DashboardShell>
  );
}
