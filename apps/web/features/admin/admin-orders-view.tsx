'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Receipt } from 'lucide-react';
import { useState } from 'react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import {
  DevFixtureNotice,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
} from '@/components/shared/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api/client';
import { devOrdersFixture, isDevFixturesAllowed } from '@/lib/fixtures/dev-fixtures';
import { queryKeys } from '@/lib/query/keys';
import { formatUsd, formatUtcDate } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type { Order, Paginated } from '@/types/api';

export function AdminOrdersView() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );

  const ordersQuery = useQuery({
    queryKey: queryKeys.admin.orders(user?.id ?? 'anon', page),
    queryFn: () =>
      apiFetch<Paginated<Order>>(`/api/v1/billing/admin/orders?page=${page}&pageSize=20`),
    enabled: Boolean(user) && !useFixtures,
  });

  if (!user) return null;

  const data = useFixtures ? devOrdersFixture : ordersQuery.data;
  const items = data?.items ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <DashboardShell user={user} title="Orders">
      {useFixtures ? <DevFixtureNotice onDisable={() => setUseFixtures(false)} /> : null}

      {!useFixtures && ordersQuery.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : !useFixtures && ordersQuery.isError ? (
        <ErrorBanner
          error={ordersQuery.error}
          title="Unable to load platform orders"
          onRetry={() => void ordersQuery.refetch()}
          onEnableDevFixtures={() => setUseFixtures(true)}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-6 h-6" aria-hidden="true" />}
          title="No orders recorded"
          description="Stripe checkout orders across the platform will appear here."
        />
      ) : (
        <div className="bg-surface rounded-md border border-border-muted overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-muted bg-background/60">
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">Date</th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">Order ID</th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">Course ID</th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">Payment</th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">
                  Fulfillment
                </th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone text-right">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-muted font-body text-body-md">
              {items.map((order) => (
                <tr key={order.id}>
                  <td className="px-lg py-md text-muted-stone tabular-nums whitespace-nowrap">
                    {formatUtcDate(order.createdAt)}
                  </td>
                  <td className="px-lg py-md text-on-surface font-mono text-label-sm">
                    {order.id.slice(0, 8)}…
                  </td>
                  <td className="px-lg py-md text-muted-stone font-mono text-label-sm">
                    {order.courseId.slice(0, 8)}…
                  </td>
                  <td className="px-lg py-md">
                    <Badge
                      variant={
                        order.status === 'PAID'
                          ? 'success'
                          : order.status === 'PENDING'
                            ? 'warning'
                            : 'error'
                      }
                    >
                      {order.status}
                    </Badge>
                  </td>
                  <td className="px-lg py-md">
                    <Badge
                      variant={
                        order.fulfillmentStatus === 'DONE'
                          ? 'success'
                          : order.fulfillmentStatus === 'FAILED'
                            ? 'error'
                            : 'warning'
                      }
                    >
                      {order.fulfillmentStatus}
                    </Badge>
                  </td>
                  <td className="px-lg py-md text-right text-on-surface tabular-nums">
                    {formatUsd(order.amountCents, order.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && !useFixtures ? (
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
    </DashboardShell>
  );
}
