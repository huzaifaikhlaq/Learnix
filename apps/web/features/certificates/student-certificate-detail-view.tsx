'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, Download } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ErrorBanner, LoadingSkeleton } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { downloadCertificatePdfFile } from '@/features/certificates/student-certificates-view';
import { apiFetch } from '@/lib/api/client';
import { devCertificatesFixture, isDevFixturesAllowed } from '@/lib/fixtures/dev-fixtures';
import { queryKeys } from '@/lib/query/keys';
import { formatUtcDate } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type { Certificate } from '@/types/api';

export function StudentCertificateDetailView({ certificateId }: { certificateId: string }) {
  const { user } = useAuth();
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const certificatesQuery = useQuery({
    queryKey: queryKeys.student.certificates(user?.id ?? 'anon'),
    queryFn: () => apiFetch<Certificate[]>('/api/v1/me/certificates'),
    enabled: Boolean(user) && !useFixtures,
  });

  const cert = useFixtures
    ? devCertificatesFixture.find((c) => c.id === certificateId) ?? devCertificatesFixture[0]
    : certificatesQuery.data?.find((c) => c.id === certificateId);

  const handleDownload = async () => {
    if (!cert) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      await downloadCertificatePdfFile(cert.id, `learnix-certificate-${cert.verificationCode}.pdf`);
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : 'Unable to download PDF.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="no-print bg-surface border-b border-border-muted px-md sm:px-lg lg:px-xl h-16 flex items-center justify-between">
        <Link
          href="/student/certificates"
          className="inline-flex items-center gap-xs font-label text-label-md text-muted-stone hover:text-on-surface"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>My certificates</span>
        </Link>
        {cert ? (
          <Button disabled={downloading || useFixtures} onClick={() => void handleDownload()}>
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{downloading ? 'Downloading...' : 'Download PDF'}</span>
          </Button>
        ) : null}
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-md sm:px-lg py-2xl flex flex-col items-center justify-center gap-lg">
        {downloadError ? <ErrorBanner error={new Error(downloadError)} title="Download failed" /> : null}

        {!useFixtures && certificatesQuery.isLoading ? (
          <LoadingSkeleton rows={2} className="w-full" />
        ) : !useFixtures && certificatesQuery.isError ? (
          <ErrorBanner
            error={certificatesQuery.error}
            title="Unable to load certificate"
            onRetry={() => void certificatesQuery.refetch()}
            onEnableDevFixtures={() => setUseFixtures(true)}
          />
        ) : !cert ? (
          <ErrorBanner
            error={new Error('Certificate not found for this account.')}
            title="Certificate not found"
          />
        ) : (
          <article className="w-full bg-surface rounded-lg border-2 border-primary/20 p-xl sm:p-3xl flex flex-col gap-2xl">
            <div className="flex items-center justify-between border-b border-border-muted pb-lg">
              <div className="flex items-center gap-sm">
                <span className="w-8 h-8 rounded bg-primary text-on-primary flex items-center justify-center">
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="font-headline text-headline-sm text-on-surface">Learnix</span>
              </div>
              <span className="font-label text-label-sm text-muted-stone tabular-nums">
                Verification code: {cert.verificationCode}
              </span>
            </div>

            <div className="flex flex-col gap-md py-lg">
              <span className="font-label text-label-md text-primary">
                Certificate of completion
              </span>
              <p className="font-body text-body-lg text-muted-stone">This certifies that</p>
              <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-on-surface">
                {cert.studentName}
              </h1>
              <p className="font-body text-body-lg text-muted-stone">
                has successfully completed all required lessons and assessments for the course
              </p>
              <h2 className="font-headline text-headline-lg text-primary">{cert.courseTitle}</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-lg pt-lg border-t border-border-muted">
              <div className="flex flex-col gap-xs">
                <span className="font-label text-label-sm text-muted-stone">Verification link</span>
                <Link
                  href={`/verify/${encodeURIComponent(cert.verificationCode)}`}
                  className="font-title text-title-md text-primary hover:underline"
                >
                  /verify/{cert.verificationCode}
                </Link>
              </div>
              <div className="flex flex-col gap-xs">
                <span className="font-label text-label-sm text-muted-stone">Date of issue</span>
                <span className="font-title text-title-md text-on-surface tabular-nums">
                  {formatUtcDate(cert.issuedAt)}
                </span>
              </div>
            </div>
          </article>
        )}
      </main>
    </div>
  );
}
