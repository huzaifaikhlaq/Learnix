import { CourseEditorView } from '@/features/courses/course-editor-view';

export default async function EditCoursePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CourseEditorView courseId={id} />;
}
