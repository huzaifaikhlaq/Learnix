'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Clock, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ErrorBanner } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api/client';
import { queryKeys } from '@/lib/query/keys';
import { formatUsd, formatUtcDateTime } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type { Order } from '@/types/api';

export function CheckoutSuccessView() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const orderId = searchParams.get('orderId') ?? searchParams.get('order_id') ?? '';

  const orderQuery = useQuery({
    queryKey: queryKeys.student.order(user?.id ?? 'anon', orderId || 'none'),
    queryFn: () => apiFetch<Order>(`/api/v1/billing/orders/${orderId}`),
    enabled: Boolean(user) && Boolean(orderId),
    refetchInterval: (query) => {
      const order = query.state.data;
      if (!order) return 2500;
      if (order.status === 'FAILED' || order.status === 'EXPIRED') return false;
      if (order.status === 'PAID' && order.fulfillmentStatus === 'DONE') return false;
      if (order.fulfillmentStatus === 'FAILED') return false;
      return 2500;
    },
  });

  if (!orderId) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-md sm:p-lg">
        <main className="max-w-lg w-full bg-surface rounded-lg border border-border-muted p-xl flex flex-col gap-lg">
          <h1 className="font-headline text-headline-lg text-on-surface">
            Missing order reference
          </h1>
          <p className="font-body text-body-md text-muted-stone">
            Return to your payment history to check the status of your recent checkout.
          </p>
          <Link
            href="/student/orders"
            className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg"
          >
            View payment history
          </Link>
        </main>
      </div>
    );
  }

  const order = orderQuery.data;
  const isGranted = order?.status === 'PAID' && order?.fulfillmentStatus === 'DONE';
  const isPaymentConfirmedPendingGrant =
    order?.status === 'PAID' && order?.fulfillmentStatus !== 'DONE';
  const isFailed =
    order?.status === 'FAILED' ||
    order?.status === 'EXPIRED' ||
    order?.fulfillmentStatus === 'FAILED';

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-md sm:p-lg">
      <main className="max-w-lg w-full bg-surface rounded-lg border border-border-muted p-xl flex flex-col gap-lg">
        {orderQuery.isError ? (
          <ErrorBanner
            error={orderQuery.error}
            title="Unable to verify order status"
            onRetry={() => void orderQuery.refetch()}
          />
        ) : !order ? (
          <div className="flex flex-col items-center gap-md py-lg text-center">
            <Loader2 className="w-7 h-7 text-primary animate-spin" aria-hidden="true" />
            <h1 className="font-headline text-headline-md text-on-surface">
              Verifying payment and enrollment
            </h1>
            <p className="font-body text-body-md text-muted-stone">
              Checking authoritative order status with the Billing service...
            </p>
          </div>
        ) : (
          <>
            {isGranted ? (
              <div className="w-12 h-12 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>
            ) : isFailed ? (
              <div className="w-12 h-12 rounded-full bg-error-container text-on-error-container flex items-center justify-center">
                <AlertCircle className="w-6 h-6" aria-hidden="true" />
              </div>
            ) : (
              <div className="w-12 h-12 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center">
                <Clock className="w-6 h-6" aria-hidden="true" />
              </div>
            )}

            <div className="flex flex-col gap-xs">
              <h1 className="font-headline text-headline-lg text-on-surface">
                {isGranted
                  ? 'Enrollment confirmed'
                  : isPaymentConfirmedPendingGrant
                    ? 'Payment confirmed · Granting enrollment'
                    : isFailed
                      ? 'Order did not complete'
                      : 'Waiting for payment confirmation'}
              </h1>
              <p className="font-body text-body-md text-muted-stone">
                {isGranted
                  ? 'Your payment was verified and your course enrollment is active.'
                  : isPaymentConfirmedPendingGrant
                    ? 'Stripe payment succeeded. Our fulfillment worker is granting your course enrollment now.'
                    : isFailed
                      ? 'This checkout session expired or failed. No enrollment was granted.'
                      : 'Waiting for Stripe webhook confirmation. This page checks automatically.'}
              </p>
            </div>

            <div className="bg-background rounded-md border border-border-muted p-md flex flex-col gap-sm">
              <div className="flex items-center justify-between font-body text-body-md">
                <span className="text-muted-stone">Order ID</span>
                <span className="text-on-surface font-mono text-label-sm">{order.id}</span>
              </div>
              <div className="flex items-center justify-between font-body text-body-md">
                <span className="text-muted-stone">Amount</span>
                <span className="text-on-surface tabular-nums">
                  {formatUsd(order.amountCents, order.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between font-body text-body-md">
                <span className="text-muted-stone">Payment status</span>
                <span className="text-on-surface">{order.status}</span>
              </div>
              <div className="flex items-center justify-between font-body text-body-md">
                <span className="text-muted-stone">Enrollment fulfillment</span>
                <span className="text-on-surface">{order.fulfillmentStatus}</span>
              </div>
              <div className="flex items-center justify-between font-body text-body-md">
                <span className="text-muted-stone">Created</span>
                <span className="text-on-surface tabular-nums">
                  {formatUtcDateTime(order.createdAt)}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-sm">
              {isGranted ? (
                <Link
                  href={`/learn/${order.courseId}`}
                  className="w-full sm:w-auto flex-1 inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg"
                >
                  Start learning
                </Link>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => void orderQuery.refetch()}
                  className="w-full sm:w-auto flex-1"
                >
                  Refresh status
                </Button>
              )}
              <Link
                href="/student/orders"
                className="w-full sm:w-auto inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-surface border border-border-muted text-on-surface hover:bg-background font-label text-label-lg"
              >
                Payment history
              </Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
