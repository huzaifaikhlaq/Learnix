'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Library } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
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
import { Input, Select } from '@/components/ui/input';
import { apiFetch } from '@/lib/api/client';
import { devCoursesFixture, isDevFixturesAllowed } from '@/lib/fixtures/dev-fixtures';
import { queryKeys } from '@/lib/query/keys';
import { formatPriceCents } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type { Course, Paginated } from '@/types/api';

export function AdminCoursesView() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [page] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | Course['status']>('ALL');
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );
  const [actionError, setActionError] = useState<unknown>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const coursesQuery = useQuery({
    queryKey: queryKeys.admin.courses(user?.id ?? 'anon', page),
    queryFn: () => apiFetch<Paginated<Course>>(`/api/v1/admin/courses?page=${page}&pageSize=50`),
    enabled: Boolean(user) && !useFixtures,
  });

  const unpublishMutation = useMutation({
    mutationFn: (courseId: string) =>
      apiFetch<Course>(`/api/v1/admin/courses/${courseId}/unpublish`, {
        method: 'POST',
        body: {},
      }),
    onSuccess: async (course) => {
      setActionError(null);
      setSuccessMsg(`Course "${course.title}" was unpublished.`);
      if (user) {
        await queryClient.invalidateQueries({ queryKey: queryKeys.admin.courses(user.id, page) });
      }
    },
    onError: (err) => setActionError(err),
  });

  const filtered = useMemo(() => {
    const items = useFixtures ? devCoursesFixture : coursesQuery.data?.items ?? [];
    const q = search.trim().toLowerCase();
    return items.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (q && !c.title.toLowerCase().includes(q) && !c.instructorName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [useFixtures, coursesQuery.data, search, statusFilter]);

  if (!user) return null;

  return (
    <DashboardShell user={user} title="Courses">
      {useFixtures ? <DevFixtureNotice onDisable={() => setUseFixtures(false)} /> : null}
      {successMsg ? <SuccessBanner message={successMsg} /> : null}
      {actionError ? <ErrorBanner error={actionError} title="Moderation failed" /> : null}

      <div className="flex flex-wrap items-center gap-md">
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by course title or instructor"
          className="flex-1 min-w-[220px]"
        />
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | Course['status'])}
          className="w-auto min-w-[160px]"
        >
          <option value="ALL">All statuses</option>
          <option value="PUBLISHED">Published</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
        </Select>
      </div>

      {!useFixtures && coursesQuery.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : !useFixtures && coursesQuery.isError ? (
        <ErrorBanner
          error={coursesQuery.error}
          title="Unable to load courses"
          onRetry={() => void coursesQuery.refetch()}
          onEnableDevFixtures={() => setUseFixtures(true)}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Library className="w-6 h-6" aria-hidden="true" />}
          title="No courses found"
          description="No courses matched your current filter."
        />
      ) : (
        <div className="bg-surface rounded-md border border-border-muted overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-muted bg-background/60">
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">
                  Course title
                </th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">
                  Instructor
                </th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">Status</th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone text-right">
                  Price
                </th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-muted font-body text-body-md">
              {filtered.map((course) => (
                <tr key={course.id}>
                  <td className="px-lg py-md text-on-surface font-medium">{course.title}</td>
                  <td className="px-lg py-md text-muted-stone">{course.instructorName}</td>
                  <td className="px-lg py-md">
                    <Badge variant={course.status === 'PUBLISHED' ? 'success' : 'neutral'}>
                      {course.status}
                    </Badge>
                  </td>
                  <td className="px-lg py-md text-right tabular-nums">
                    {formatPriceCents(course.priceCents, course.currency)}
                  </td>
                  <td className="px-lg py-md text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-sm">
                      <Link
                        href={`/courses/${course.id}`}
                        className="font-label text-label-md text-primary hover:text-primary-hover"
                      >
                        View
                      </Link>
                      {course.status === 'PUBLISHED' ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={unpublishMutation.isPending || useFixtures}
                          onClick={() => unpublishMutation.mutate(course.id)}
                        >
                          Unpublish
                        </Button>
                      ) : null}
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
