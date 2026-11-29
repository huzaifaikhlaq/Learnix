'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { FormField, Input } from '@/components/ui/input';
import { apiFetch, ApiClientError } from '@/lib/api/client';
import { RegisterInputSchema, type User } from '@/types/api';

const RegisterFormSchema = RegisterInputSchema.extend({
  confirmPassword: z.string().min(1, 'Please confirm your password.'),
}).refine((data) => data.password === data.confirmPassword, {
  path: ['confirmPassword'],
  message: 'Passwords do not match.',
});

type RegisterFormValues = z.infer<typeof RegisterFormSchema>;

export function RegisterForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [createdUser, setCreatedUser] = useState<User | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(RegisterFormSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const user = await apiFetch<User>('/api/v1/auth/register', {
        method: 'POST',
        body: {
          name: values.name,
          email: values.email,
          password: values.password,
        },
        retryOnExpired: false,
      });
      setCreatedUser(user);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
      } else {
        setServerError('Unable to create account right now.');
      }
    }
  };

  if (createdUser) {
    return (
      <div className="bg-surface rounded-lg border border-border-muted p-xl flex flex-col gap-lg">
        <div className="w-10 h-10 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
          <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Account created</h1>
          <p className="font-body text-body-md text-muted-stone">
            Your student account for <strong className="text-on-surface">{createdUser.email}</strong>{' '}
            is ready. Sign in to access courses and your dashboard.
          </p>
        </div>
        <Link
          href="/login"
          className="w-full inline-flex items-center justify-center px-md py-sm min-h-[40px] rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-lg"
        >
          Continue to sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-surface rounded-lg border border-border-muted p-xl flex flex-col gap-lg">
      <div className="flex flex-col gap-xs">
        <h1 className="font-headline text-headline-lg text-on-surface">Create your account</h1>
        <p className="font-body text-body-md text-muted-stone">
          Join Learnix as a student to enroll in courses and live classes.
        </p>
      </div>

      <div className="flex items-start gap-sm p-sm rounded bg-sage/50 text-on-sage border border-border-muted">
        <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="font-body text-label-sm">
          Public registration creates a Student account. Instructor roles are assigned by an
          administrator.
        </p>
      </div>

      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-sm p-md rounded bg-error-container text-on-error-container border border-error/20"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-body text-body-md">{serverError}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-md" noValidate>
        <FormField label="Full name" htmlFor="reg-name" error={errors.name?.message}>
          <Input
            id="reg-name"
            type="text"
            autoComplete="name"
            placeholder="Maya Lin"
            hasError={Boolean(errors.name)}
            {...register('name')}
          />
        </FormField>

        <FormField label="Email address" htmlFor="reg-email" error={errors.email?.message}>
          <Input
            id="reg-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            hasError={Boolean(errors.email)}
            {...register('email')}
          />
        </FormField>

        <FormField
          label="Password"
          htmlFor="reg-password"
          hint="Must be at least 12 characters."
          error={errors.password?.message}
        >
          <Input
            id="reg-password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 12 characters"
            hasError={Boolean(errors.password)}
            {...register('password')}
          />
        </FormField>

        <FormField
          label="Confirm password"
          htmlFor="reg-confirm"
          error={errors.confirmPassword?.message}
        >
          <Input
            id="reg-confirm"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            hasError={Boolean(errors.confirmPassword)}
            {...register('confirmPassword')}
          />
        </FormField>

        <Button type="submit" disabled={isSubmitting} className="w-full mt-xs">
          {isSubmitting ? 'Creating account...' : 'Create account'}
        </Button>
      </form>

      <p className="font-body text-body-md text-muted-stone text-center pt-sm border-t border-border-muted">
        Already have an account?
        <Link
          href="/login"
          className="font-label text-label-md text-primary hover:text-primary-hover ml-xs"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
