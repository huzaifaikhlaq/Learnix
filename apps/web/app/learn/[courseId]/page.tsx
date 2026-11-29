import { CoursePlayerView } from '@/features/learning/course-player-view';

export default async function LearnCoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ lesson?: string }>;
}) {
  const { courseId } = await params;
  const { lesson } = await searchParams;
  return <CoursePlayerView courseId={courseId} initialLessonId={lesson ?? null} />;
}
