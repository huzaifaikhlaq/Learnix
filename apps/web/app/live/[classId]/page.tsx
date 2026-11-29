import { LiveClassroomView } from '@/features/live-classes/live-classroom-view';

export default async function LiveClassroomPage({
  params,
}: {
  params: Promise<{ classId: string }>;
}) {
  const { classId } = await params;
  return <LiveClassroomView classId={classId} />;
}
