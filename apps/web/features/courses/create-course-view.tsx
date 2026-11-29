'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { ErrorBanner } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { FormField, Input, Textarea } from '@/components/ui/input';
import { apiFetch } from '@/lib/api/client';
import { useAuth } from '@/providers/auth-provider';
import type { Course } from '@/types/api';

const CreateCourseFormSchema = z.object({
  title: z.string().trim().min(1, 'Course title is required.').max(160),
  description: z.string().trim().min(1, 'Description is required.'),
  priceUsd: z.coerce
    .number()
    .min(0, 'Price cannot be negative.')
    .max(10000, 'Price cannot exceed $10,000.'),
  thumbnailUrl: z
    .string()
    .trim()
    .refine((val) => val === '' || /^https?:\/\/.+/.test(val), {
      message: 'Thumbnail must be a valid http(s) URL or left blank.',
    }),
});

type CreateCourseFormValues = z.infer<typeof CreateCourseFormSchema>;

export function CreateCourseView() {
  const router = useRouter();
  const { user } = useAuth();
  const [serverError, setServerError] = useState<unknown>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateCourseFormValues>({
    resolver: zodResolver(CreateCourseFormSchema),
    defaultValues: {
      title: '',
      description: '',
      priceUsd: 0,
      thumbnailUrl: '',
    },
  });

  if (!user) return null;

  const onSubmit = async (values: CreateCourseFormValues) => {
    setServerError(null);
    try {
      const course = await apiFetch<Course>('/api/v1/courses', {
        method: 'POST',
        body: {
          title: values.title,
          description: values.description,
          priceCents: Math.round(values.priceUsd * 100),
          thumbnailUrl: values.thumbnailUrl.trim() ? values.thumbnailUrl.trim() : null,
        },
      });
      router.push(`/instructor/courses/${course.id}/edit`);
    } catch (error) {
      setServerError(error);
    }
  };

  return (
    <DashboardShell
      user={user}
      title="Create course"
      headerAction={
        <Link
          href="/instructor/courses"
          className="inline-flex items-center gap-xs font-label text-label-md text-muted-stone hover:text-on-surface"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to courses</span>
        </Link>
      }
    >
      <div className="max-w-2xl flex flex-col gap-lg">
        {serverError ? (
          <ErrorBanner error={serverError} title="Unable to create draft course" />
        ) : null}

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="bg-surface rounded-lg border border-border-muted p-xl flex flex-col gap-lg"
          noValidate
        >
          <div className="flex flex-col gap-xs">
            <h2 className="font-headline text-headline-sm text-on-surface">Course metadata</h2>
            <p className="font-body text-body-md text-muted-stone">
              Courses start as a draft so you can organize sections, upload videos, and add quizzes
              before publishing.
            </p>
          </div>

          <FormField label="Course title" htmlFor="course-title" error={errors.title?.message}>
            <Input
              id="course-title"
              placeholder="Introduction to Web Development"
              hasError={Boolean(errors.title)}
              {...register('title')}
            />
          </FormField>

          <FormField
            label="Description"
            htmlFor="course-desc"
            error={errors.description?.message}
          >
            <Textarea
              id="course-desc"
              rows={4}
              placeholder="Describe what students will learn and build..."
              hasError={Boolean(errors.description)}
              {...register('description')}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <FormField
              label="Price (USD)"
              htmlFor="course-price"
              hint="Enter 0 for a free course."
              error={errors.priceUsd?.message}
            >
              <Input
                id="course-price"
                type="number"
                step="0.01"
                min="0"
                hasError={Boolean(errors.priceUsd)}
                {...register('priceUsd')}
              />
            </FormField>

            <FormField
              label="Thumbnail URL (optional)"
              htmlFor="course-thumb"
              error={errors.thumbnailUrl?.message}
            >
              <Input
                id="course-thumb"
                type="url"
                placeholder="https://..."
                hasError={Boolean(errors.thumbnailUrl)}
                {...register('thumbnailUrl')}
              />
            </FormField>
          </div>

          <div className="flex items-center justify-end gap-sm pt-sm border-t border-border-muted">
            <Link
              href="/instructor/courses"
              className="inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-surface border border-border-muted text-on-surface hover:bg-background font-label text-label-lg"
            >
              Cancel
            </Link>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creating draft...' : 'Create draft course'}
            </Button>
          </div>
        </form>
      </div>
    </DashboardShell>
  );
}
