import { QuizRunnerView } from '@/features/quizzes/quiz-runner-view';

export default async function LearnQuizPage({
  params,
}: {
  params: Promise<{ courseId: string; quizId: string }>;
}) {
  const { courseId, quizId } = await params;
  return <QuizRunnerView courseId={courseId} quizId={quizId} />;
}
