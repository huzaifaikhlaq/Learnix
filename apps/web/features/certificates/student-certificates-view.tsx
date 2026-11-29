'use client';

import { useQuery } from '@tanstack/react-query';
import { Award, Download, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import {
  DevFixtureNotice,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
} from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api/client';
import { devCertificatesFixture, isDevFixturesAllowed } from '@/lib/fixtures/dev-fixtures';
import { queryKeys } from '@/lib/query/keys';
import { formatUtcDate } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type { Certificate } from '@/types/api';

export async function downloadCertificatePdfFile(certificateId: string, filename: string) {
  const res = await fetch(`/api/v1/certificates/${certificateId}/pdf`, {
    method: 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Failed to download PDF (status ${res.status}).`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function StudentCertificatesView() {
  const { user } = useAuth();
  const [useFixtures, setUseFixtures] = useState(
    isDevFixturesAllowed && process.env.NEXT_PUBLIC_DEV_FIXTURES === 'true',
  );
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const certificatesQuery = useQuery({
    queryKey: queryKeys.student.certificates(user?.id ?? 'anon'),
    queryFn: () => apiFetch<Certificate[]>('/api/v1/me/certificates'),
    enabled: Boolean(user) && !useFixtures,
  });

  if (!user) return null;

  const certificates = useFixtures ? devCertificatesFixture : certificatesQuery.data ?? [];

  const handleDownload = async (cert: Certificate) => {
    setDownloadError(null);
    setDownloadingId(cert.id);
    try {
      await downloadCertificatePdfFile(cert.id, `learnix-certificate-${cert.verificationCode}.pdf`);
    } catch (error) {
      setDownloadError(
        error instanceof Error ? error.message : 'Unable to download certificate PDF.',
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <DashboardShell user={user} title="Certificates">
      {useFixtures ? <DevFixtureNotice onDisable={() => setUseFixtures(false)} /> : null}

      <p className="font-body text-body-md text-muted-stone">
        Downloadable PDF certificates and public verification links for courses you have completed.
      </p>

      {downloadError ? (
        <ErrorBanner error={new Error(downloadError)} title="Download failed" />
      ) : null}

      {!useFixtures && certificatesQuery.isLoading ? (
        <LoadingSkeleton rows={2} />
      ) : !useFixtures && certificatesQuery.isError ? (
        <ErrorBanner
          error={certificatesQuery.error}
          title="Unable to load certificates"
          onRetry={() => void certificatesQuery.refetch()}
          onEnableDevFixtures={() => setUseFixtures(true)}
        />
      ) : certificates.length === 0 ? (
        <EmptyState
          icon={<Award className="w-6 h-6" aria-hidden="true" />}
          title="No certificates issued yet"
          description="Finish all required lessons and quizzes in a course to unlock your completion certificate."
          action={
            <Link
              href="/student/courses"
              className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg"
            >
              View my learning
            </Link>
          }
        />
      ) : (
        <div className="bg-surface rounded-md border border-border-muted divide-y divide-border-muted">
          {certificates.map((cert) => (
            <div
              key={cert.id}
              className="p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md"
            >
              <div className="flex items-start gap-md">
                <div className="w-10 h-10 rounded bg-sage text-on-sage flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-xs">
                  <h2 className="font-headline text-title-lg text-on-surface">{cert.courseTitle}</h2>
                  <p className="font-body text-body-md text-muted-stone">
                    Recipient: {cert.studentName} · Issued{' '}
                    <span className="tabular-nums">{formatUtcDate(cert.issuedAt)}</span>
                  </p>
                  <span className="font-label text-label-sm text-muted-stone tabular-nums">
                    Verification code: {cert.verificationCode}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-sm shrink-0">
                <Link
                  href={`/verify/${encodeURIComponent(cert.verificationCode)}`}
                  className="inline-flex items-center justify-center gap-xs px-md py-sm min-h-[40px] rounded bg-surface border border-border-muted text-on-surface hover:bg-background font-label text-label-md"
                >
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  <span>Verify</span>
                </Link>
                <Link
                  href={`/student/certificates/${cert.id}`}
                  className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-surface border border-border-muted text-on-surface hover:bg-background font-label text-label-md"
                >
                  View
                </Link>
                <Button
                  disabled={downloadingId === cert.id || useFixtures}
                  onClick={() => void handleDownload(cert)}
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>{downloadingId === cert.id ? 'Downloading...' : 'Download PDF'}</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
