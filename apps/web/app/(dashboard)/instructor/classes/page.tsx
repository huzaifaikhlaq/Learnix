import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/shared/states';
import { InstructorClassesView } from '@/features/live-classes/instructor-classes-view';

export default function InstructorClassesPage() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={3} />}>
      <InstructorClassesView />
    </Suspense>
  );
}
