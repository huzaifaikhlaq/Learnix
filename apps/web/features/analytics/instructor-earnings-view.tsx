'use client';

import { useQuery } from '@tanstack/react-query';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { ChevronLeft, ChevronRight, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import {
  DevFixtureNotice,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
} from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api/client';
import {
  devInstructorEarningsFixture,
  isDevFixturesAllowed,
} from '@/lib/fixtures/dev-fixtures';
import { queryKeys } from '@/lib/query/keys';
import { formatUsd, formatUtcDate } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type { InstructorEarnings } from '@/types/api';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export function InstructorEarningsView() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );

  const earningsQuery = useQuery({
    queryKey: queryKeys.instructor.earnings(user?.id ?? 'anon', page),
    queryFn: () =>
      apiFetch<InstructorEarnings>(
        `/api/v1/billing/instructor/earnings?page=${page}&pageSize=20`,
      ),
    enabled: Boolean(user) && !useFixtures,
  });

  if (!user) return null;

  const earnings = useFixtures ? devInstructorEarningsFixture : earningsQuery.data;
  const totalPages =
    earnings?.total && earnings.pageSize
      ? Math.max(1, Math.ceil(earnings.total / earnings.pageSize))
      : 1;

  return (
    <DashboardShell user={user} title="Earnings">
      {useFixtures ? <DevFixtureNotice onDisable={() => setUseFixtures(false)} /> : null}

      {!useFixtures && earningsQuery.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : !useFixtures && earningsQuery.isError ? (
        <ErrorBanner
          error={earningsQuery.error}
          title="Unable to load earnings ledger"
          onRetry={() => void earningsQuery.refetch()}
          onEnableDevFixtures={() => setUseFixtures(true)}
        />
      ) : !earnings ? null : (
        <>
          {/* Financial Summary (Stitch Screen 40) */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <div className="bg-surface rounded-md border border-border-muted p-lg flex flex-col gap-xs">
              <span className="font-label text-label-sm text-muted-stone">
                Net instructor earnings (80% share)
              </span>
              <span className="font-headline text-headline-lg text-primary tabular-nums">
                {formatUsd(earnings.netCents, earnings.currency)}
              </span>
              <span className="font-body text-label-sm text-muted-stone">
                Estimated ledger balance before processing fees/taxes; not withdrawable funds.
              </span>
            </div>
            <div className="bg-surface rounded-md border border-border-muted p-lg flex flex-col gap-xs">
              <span className="font-label text-label-sm text-muted-stone">
                Gross course sales
              </span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {formatUsd(earnings.grossCents, earnings.currency)}
              </span>
              <span className="font-body text-label-sm text-muted-stone tabular-nums">
                {earnings.items.length} ledger {earnings.items.length === 1 ? 'entry' : 'entries'}{' '}
                on this page
              </span>
            </div>
          </section>

          {/* Chart.js Revenue Visualization */}
          <section className="bg-surface rounded-md border border-border-muted p-lg flex flex-col gap-md">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Daily net revenue (UTC)
            </h2>
            {earnings.series.length === 0 ? (
              <p className="font-body text-body-md text-muted-stone">
                No daily revenue entries recorded yet.
              </p>
            ) : (
              <div className="h-64 w-full">
                <Bar
                  data={{
                    labels: earnings.series.map((pt) => pt.date),
                    datasets: [
                      {
                        label: `Net earnings (${earnings.currency})`,
                        data: earnings.series.map((pt) => Number((pt.netCents / 100).toFixed(2))),
                        backgroundColor: '#17483E',
                        borderRadius: 4,
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { display: false },
                    },
                    scales: {
                      y: {
                        beginAtZero: true,
                        ticks: {
                          callback: (val) => `$${val}`,
                        },
                      },
                    },
                  }}
                />
              </div>
            )}
          </section>

          {/* Ledger Table */}
          <section className="bg-surface rounded-md border border-border-muted overflow-x-auto">
            <div className="px-lg py-md border-b border-border-muted">
              <h2 className="font-headline text-headline-sm text-on-surface">Ledger transactions</h2>
            </div>
            {earnings.items.length === 0 ? (
              <div className="p-lg">
                <EmptyState
                  icon={<Wallet className="w-6 h-6" aria-hidden="true" />}
                  title="No transactions yet"
                  description="Completed paid course purchases will appear in this ledger."
                />
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-muted bg-background/60">
                    <th className="px-lg py-sm font-label text-label-sm text-muted-stone">Date</th>
                    <th className="px-lg py-sm font-label text-label-sm text-muted-stone">
                      Course ID
                    </th>
                    <th className="px-lg py-sm font-label text-label-sm text-muted-stone text-right">
                      Gross
                    </th>
                    <th className="px-lg py-sm font-label text-label-sm text-muted-stone text-right">
                      Net (80%)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-muted font-body text-body-md">
                  {earnings.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-lg py-md text-muted-stone tabular-nums whitespace-nowrap">
                        {formatUtcDate(item.createdAt)}
                      </td>
                      <td className="px-lg py-md text-on-surface font-mono text-label-sm">
                        {item.courseId.slice(0, 8)}…
                      </td>
                      <td className="px-lg py-md text-right text-muted-stone tabular-nums">
                        {formatUsd(item.amountCents, earnings.currency)}
                      </td>
                      <td className="px-lg py-md text-right text-on-surface font-medium tabular-nums">
                        {formatUsd(item.netCents, earnings.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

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
        </>
      )}
    </DashboardShell>
  );
}
