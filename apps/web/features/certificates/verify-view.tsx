'use client';

import { useQuery } from '@tanstack/react-query';
import { Award, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { ErrorBanner, LoadingSkeleton } from '@/components/shared/states';
import { apiFetch } from '@/lib/api/client';
import { queryKeys } from '@/lib/query/keys';
import { formatUtcDate } from '@/lib/utils/format';
import type { CertificateVerification } from '@/types/api';

export function CertificateVerifyView({ code }: { code: string }) {
  const query = useQuery({
    queryKey: queryKeys.verify(code),
    queryFn: () =>
      apiFetch<CertificateVerification>(
        `/api/v1/certificates/verify/${encodeURIComponent(code)}`,
      ),
  });

  return (
    <div className="max-w-3xl w-full mx-auto px-md sm:px-lg py-2xl flex flex-col gap-xl">
      <div className="flex flex-col gap-xs">
        <span className="font-label text-label-md text-primary">Public verification</span>
        <h1 className="font-headline text-headline-lg text-on-background">
          Certificate verification
        </h1>
        <p className="font-body text-body-md text-muted-stone tabular-nums">
          Verification code: <code className="font-medium text-on-background">{code}</code>
        </p>
      </div>

      {query.isLoading ? (
        <LoadingSkeleton rows={2} />
      ) : query.isError ? (
        <ErrorBanner
          error={query.error}
          title="Certificate could not be verified"
          onRetry={() => void query.refetch()}
        />
      ) : query.data ? (
        <article className="bg-surface rounded-lg border-2 border-primary/20 p-xl sm:p-2xl flex flex-col gap-lg">
          <div className="flex items-center justify-between border-b border-border-muted pb-md">
            <div className="inline-flex items-center gap-sm px-sm py-xs rounded bg-success-container text-on-success-container font-label text-label-md">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Verified authentic</span>
            </div>
            <Award className="w-6 h-6 text-primary" aria-hidden="true" />
          </div>

          <div className="flex flex-col gap-sm">
            <span className="font-label text-label-sm text-muted-stone">Course completed</span>
            <h2 className="font-headline text-headline-md text-primary">{query.data.courseTitle}</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md pt-md border-t border-border-muted">
            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-sm text-muted-stone">Issued on</span>
              <span className="font-title text-title-md text-on-surface tabular-nums">
                {formatUtcDate(query.data.issuedAt)}
              </span>
            </div>
            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-sm text-muted-stone">Verification code</span>
              <span className="font-title text-title-md text-on-surface tabular-nums">{code}</span>
            </div>
          </div>
        </article>
      ) : null}

      <div>
        <Link
          href="/courses"
          className="font-label text-label-md text-primary hover:text-primary-hover"
        >
          Browse Learnix course catalog
        </Link>
      </div>
    </div>
  );
}
