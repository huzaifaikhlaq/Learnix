'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import {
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
import { queryKeys } from '@/lib/query/keys';
import { useAuth } from '@/providers/auth-provider';
import type { AdminUserPatch, Paginated, User } from '@/types/api';

export function AdminUsersView() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | User['role']>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editRole, setEditRole] = useState<User['role']>('STUDENT');
  const [editActive, setEditActive] = useState(true);
  const [actionError, setActionError] = useState<unknown>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: queryKeys.admin.users(user?.id ?? 'anon', page),
    queryFn: () => apiFetch<Paginated<User>>(`/api/v1/admin/users?page=${page}&pageSize=20`),
    enabled: Boolean(user),
  });

  const patchUserMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: AdminUserPatch }) =>
      apiFetch<User>(`/api/v1/admin/users/${id}`, {
        method: 'PATCH',
        body: patch,
      }),
    onSuccess: async (updated) => {
      setActionError(null);
      setSuccessMsg(`Updated ${updated.email} (${updated.role}, ${updated.active ? 'Active' : 'Suspended'}).`);
      setEditingUser(null);
      if (user) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.admin.users(user.id, page) }),
          queryClient.invalidateQueries({ queryKey: queryKeys.admin.identityAnalytics(user.id) }),
        ]);
      }
    },
    onError: (err) => setActionError(err),
  });

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (usersQuery.data?.items ?? []).filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (statusFilter === 'ACTIVE' && !u.active) return false;
      if (statusFilter === 'SUSPENDED' && u.active) return false;
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [usersQuery.data, search, roleFilter, statusFilter]);

  if (!user) return null;

  const totalPages = usersQuery.data
    ? Math.max(1, Math.ceil(usersQuery.data.total / usersQuery.data.pageSize))
    : 1;

  return (
    <DashboardShell user={user} title="Users">
      {successMsg ? <SuccessBanner message={successMsg} /> : null}
      {actionError ? <ErrorBanner error={actionError} title="Unable to update user" /> : null}

      {/* Filters (Stitch Screen 43) */}
      <div className="flex flex-wrap items-center gap-md">
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or email"
          className="flex-1 min-w-[220px]"
        />
        <Select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'ALL' | User['role'])}
          className="w-auto min-w-[160px]"
        >
          <option value="ALL">All roles</option>
          <option value="STUDENT">Student</option>
          <option value="INSTRUCTOR">Instructor</option>
          <option value="ADMIN">Administrator</option>
        </Select>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'SUSPENDED')}
          className="w-auto min-w-[160px]"
        >
          <option value="ALL">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </Select>
      </div>

      {usersQuery.isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : usersQuery.isError ? (
        <ErrorBanner
          error={usersQuery.error}
          title="Unable to load users"
          onRetry={() => void usersQuery.refetch()}
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" aria-hidden="true" />}
          title="No matching users"
          description="Try clearing your search or role filters."
        />
      ) : (
        <div className="bg-surface rounded-md border border-border-muted overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-muted bg-background/60">
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">Name</th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">Email</th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">Role</th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">Status</th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-muted font-body text-body-md">
              {filteredItems.map((u) => (
                <tr key={u.id}>
                  <td className="px-lg py-md text-on-surface font-medium">{u.name}</td>
                  <td className="px-lg py-md text-muted-stone">{u.email}</td>
                  <td className="px-lg py-md">
                    <Badge variant={u.role === 'ADMIN' ? 'status' : 'neutral'}>{u.role}</Badge>
                  </td>
                  <td className="px-lg py-md">
                    <Badge variant={u.active ? 'success' : 'error'}>
                      {u.active ? 'Active' : 'Suspended'}
                    </Badge>
                  </td>
                  <td className="px-lg py-md text-right whitespace-nowrap">
                    <Button
                      variant="tertiary"
                      size="sm"
                      onClick={() => {
                        setActionError(null);
                        setSuccessMsg(null);
                        setEditingUser(u);
                        setEditRole(u.role);
                        setEditActive(u.active);
                      }}
                    >
                      Manage
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between pt-sm">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span>Previous</span>
          </Button>
          <span className="font-label text-label-md text-muted-stone tabular-nums">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="secondary"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>
      ) : null}

      <Dialog
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={editingUser ? `Manage ${editingUser.name}` : 'Manage user'}
        description="Role or active status changes immediately revoke the user's active sessions."
      >
        {editingUser ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const patch: AdminUserPatch = {};
              if (editRole !== editingUser.role) patch.role = editRole;
              if (editActive !== editingUser.active) patch.active = editActive;
              if (patch.role === undefined && patch.active === undefined) {
                setEditingUser(null);
                return;
              }
              patchUserMutation.mutate({ id: editingUser.id, patch });
            }}
            className="flex flex-col gap-md"
          >
            <FormField label="Role" htmlFor="admin-user-role">
              <Select
                id="admin-user-role"
                value={editRole}
                onChange={(e) => setEditRole(e.target.value as User['role'])}
              >
                <option value="STUDENT">Student</option>
                <option value="INSTRUCTOR">Instructor</option>
                <option value="ADMIN">Administrator</option>
              </Select>
            </FormField>

            <label className="flex items-center gap-sm cursor-pointer">
              <input
                type="checkbox"
                checked={editActive}
                onChange={(e) => setEditActive(e.target.checked)}
                className="rounded border-border-muted text-primary focus:ring-primary"
              />
              <span className="font-label text-label-md text-on-surface">Account active</span>
            </label>

            <div className="flex justify-end gap-sm pt-xs">
              <Button variant="secondary" onClick={() => setEditingUser(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={patchUserMutation.isPending}>
                {patchUserMutation.isPending ? 'Saving...' : 'Save changes'}
              </Button>
            </div>
          </form>
        ) : null}
      </Dialog>
    </DashboardShell>
  );
}
