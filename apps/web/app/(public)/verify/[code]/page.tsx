import { CertificateVerifyView } from '@/features/certificates/verify-view';

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <CertificateVerifyView code={code} />;
}
