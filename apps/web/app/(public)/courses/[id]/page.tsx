import { CourseDetailView } from '@/features/courses/course-detail-view';

export default async function CourseDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CourseDetailView courseId={id} />;
}
