'use client';

import { AlertCircle, CheckCircle2, Info, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { ApiClientError } from '@/lib/api/client';
import { isDevFixturesAllowed } from '@/lib/fixtures/dev-fixtures';
import { cn } from '@/lib/utils/format';

export function LoadingSkeleton({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading content"
      className={cn('flex flex-col gap-md animate-pulse', className)}
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-20 rounded-md bg-surface-subtle border border-border-muted"
        />
      ))}
      <span className="sr-only">Loading...</span>
    </div>
  );
}

export function CardGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading courses"
      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-lg animate-pulse"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-surface rounded-md border border-border-muted overflow-hidden flex flex-col"
        >
          <div className="aspect-video w-full bg-surface-subtle border-b border-border-muted" />
          <div className="p-md flex flex-col gap-sm">
            <div className="h-4 w-24 rounded bg-surface-subtle" />
            <div className="h-6 w-3/4 rounded bg-surface-subtle" />
            <div className="h-10 w-full rounded bg-surface-subtle" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading...</span>
    </div>
  );
}

export function ErrorBanner({
  error,
  title = 'Unable to load data',
  onRetry,
  onEnableDevFixtures,
}: {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  onEnableDevFixtures?: () => void;
}) {
  const apiError = error instanceof ApiClientError ? error : null;
  const message =
    apiError?.message ??
    (error instanceof Error ? error.message : 'An unexpected error occurred.');
  const isPendingBackend = apiError?.status === 404 || apiError?.status === 503;

  return (
    <div
      role="alert"
      className="rounded-md border border-error/30 bg-error-container text-on-error-container p-lg flex flex-col gap-sm"
    >
      <div className="flex items-start gap-sm">
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="flex flex-col gap-xs flex-1">
          <p className="font-title text-title-md">{title}</p>
          <p className="font-body text-body-md">{message}</p>
          {apiError ? (
            <p className="font-label text-label-sm opacity-80 tabular-nums">
              Status {apiError.status} · {apiError.code}
              {apiError.requestId ? ` · Request ID: ${apiError.requestId}` : ''}
            </p>
          ) : null}
        </div>
      </div>
      {(onRetry || (isDevFixturesAllowed && isPendingBackend && onEnableDevFixtures)) && (
        <div className="flex flex-wrap items-center gap-sm pt-xs">
          {onRetry ? (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          ) : null}
          {isDevFixturesAllowed && isPendingBackend && onEnableDevFixtures ? (
            <Button variant="tertiary" size="sm" onClick={onEnableDevFixtures}>
              <span>Preview with dev fixtures (backend route pending)</span>
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}

export function DevFixtureNotice({ onDisable }: { onDisable: () => void }) {
  if (!isDevFixturesAllowed) return null;
  return (
    <div className="rounded-md border border-warning/30 bg-warning-container text-on-warning-container px-md py-sm flex flex-wrap items-center justify-between gap-sm">
      <div className="flex items-center gap-sm">
        <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="font-body text-body-md">
          <strong>Development fixture preview active.</strong> Displaying contract-compatible
          sample records while Core/Media/Billing routes are pending.
        </span>
      </div>
      <Button variant="secondary" size="sm" onClick={onDisable}>
        Switch to live API
      </Button>
    </div>
  );
}

export function SuccessBanner({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="rounded-md border border-success/30 bg-success-container text-on-success-container p-md flex items-center gap-sm"
    >
      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="font-body text-body-md">{message}</span>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="bg-surface rounded-md border border-border-muted p-2xl flex flex-col items-center text-center gap-md">
      <div className="w-12 h-12 rounded-full bg-surface-subtle text-muted-stone flex items-center justify-center">
        {icon}
      </div>
      <div className="flex flex-col gap-xs max-w-md">
        <h3 className="font-headline text-headline-sm text-on-surface">{title}</h3>
        <p className="font-body text-body-md text-muted-stone">{description}</p>
      </div>
      {action ? <div className="pt-xs">{action}</div> : null}
    </div>
  );
}
