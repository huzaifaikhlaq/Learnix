'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Receipt } from 'lucide-react';
import Link from 'next/link';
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

function orderStatusBadge(status: Order['status']) {
  switch (status) {
    case 'PAID':
      return <Badge variant="success">Paid</Badge>;
    case 'PENDING':
      return <Badge variant="warning">Pending</Badge>;
    case 'EXPIRED':
    case 'FAILED':
      return <Badge variant="error">{status}</Badge>;
  }
}

function fulfillmentBadge(status: Order['fulfillmentStatus']) {
  switch (status) {
    case 'DONE':
      return <Badge variant="success">Granted</Badge>;
    case 'PENDING':
    case 'PROCESSING':
      return <Badge variant="warning">{status}</Badge>;
    case 'FAILED':
      return <Badge variant="error">Failed</Badge>;
  }
}

export function StudentOrdersView() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );

  const ordersQuery = useQuery({
    queryKey: queryKeys.student.orders(user?.id ?? 'anon', page),
    queryFn: () => apiFetch<Paginated<Order>>(`/api/v1/billing/orders?page=${page}&pageSize=20`),
    enabled: Boolean(user) && !useFixtures,
  });

  if (!user) return null;

  const data = useFixtures ? devOrdersFixture : ordersQuery.data;
  const items = data?.items ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <DashboardShell user={user} title="Payment history">
      {useFixtures ? <DevFixtureNotice onDisable={() => setUseFixtures(false)} /> : null}

      <p className="font-body text-body-md text-muted-stone">
        Course checkout orders and enrollment fulfillment status.
      </p>

      {!useFixtures && ordersQuery.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : !useFixtures && ordersQuery.isError ? (
        <ErrorBanner
          error={ordersQuery.error}
          title="Unable to load payment history"
          onRetry={() => void ordersQuery.refetch()}
          onEnableDevFixtures={() => setUseFixtures(true)}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-6 h-6" aria-hidden="true" />}
          title="No orders yet"
          description="Your paid course checkouts and fulfillment statuses will appear here."
          action={
            <Link
              href="/courses"
              className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg"
            >
              Browse courses
            </Link>
          }
        />
      ) : (
        <div className="bg-surface rounded-md border border-border-muted overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-muted bg-background/60">
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">Date</th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">Order ID</th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">Payment</th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone">
                  Enrollment
                </th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone text-right">
                  Amount
                </th>
                <th className="px-lg py-sm font-label text-label-sm text-muted-stone text-right">
                  Action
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
                  <td className="px-lg py-md">{orderStatusBadge(order.status)}</td>
                  <td className="px-lg py-md">{fulfillmentBadge(order.fulfillmentStatus)}</td>
                  <td className="px-lg py-md text-right text-on-surface tabular-nums">
                    {formatUsd(order.amountCents, order.currency)}
                  </td>
                  <td className="px-lg py-md text-right whitespace-nowrap">
                    <Link
                      href={`/courses/${order.courseId}`}
                      className="font-label text-label-md text-primary hover:text-primary-hover"
                    >
                      View course
                    </Link>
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
