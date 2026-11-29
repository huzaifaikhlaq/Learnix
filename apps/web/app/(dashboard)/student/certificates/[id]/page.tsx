import { StudentCertificateDetailView } from '@/features/certificates/student-certificate-detail-view';

export default async function StudentCertificateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StudentCertificateDetailView certificateId={id} />;
}
