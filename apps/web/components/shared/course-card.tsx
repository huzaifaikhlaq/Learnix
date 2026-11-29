import { BookOpen } from 'lucide-react';
import Link from 'next/link';
import { formatPriceCents } from '@/lib/utils/format';
import type { Course } from '@/types/api';

export function CourseCard({ course }: { course: Course }) {
  const isFree = course.priceCents === 0;
  return (
    <Link
      href={`/courses/${course.id}`}
      className="group bg-surface text-on-surface rounded-md border border-border-muted overflow-hidden flex flex-col h-full hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change"
    >
      <div className="aspect-video w-full bg-surface-subtle overflow-hidden border-b border-border-muted flex items-center justify-center">
        {course.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={course.thumbnailUrl}
            alt={course.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-xs text-muted-stone bg-sage/25">
            <BookOpen className="w-8 h-8 text-primary/70" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="p-md flex flex-col flex-1 justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-sm text-muted-stone">
              {course.sectionCount} {course.sectionCount === 1 ? 'section' : 'sections'}
            </span>
            <span className="font-label text-label-sm text-muted-stone tabular-nums">
              {course.lessonCount} {course.lessonCount === 1 ? 'lesson' : 'lessons'}
            </span>
          </div>
          <h3 className="font-headline text-title-lg text-on-surface group-hover:text-primary transition-colors duration-state-change">
            {course.title}
          </h3>
          <p className="font-body text-body-md text-muted-stone line-clamp-2">
            {course.description}
          </p>
        </div>
        <div className="flex items-center justify-between pt-sm border-t border-border-muted">
          <span className="font-body text-body-md text-muted-stone truncate pr-sm">
            {course.instructorName}
          </span>
          <span
            className={`font-label text-label-lg tabular-nums shrink-0 ${
              isFree ? 'text-success' : 'text-primary'
            }`}
          >
            {formatPriceCents(course.priceCents, course.currency)}
          </span>
        </div>
      </div>
    </Link>
  );
}
