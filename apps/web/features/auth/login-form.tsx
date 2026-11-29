'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { FormField, Input } from '@/components/ui/input';
import { apiFetch, ApiClientError } from '@/lib/api/client';
import { defaultDashboardPath, sanitizeNextPath } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import { LoginInputSchema, type LoginInput, type User } from '@/types/api';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(LoginInputSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      const user = await apiFetch<User>('/api/v1/auth/login', {
        method: 'POST',
        body: values,
        retryOnExpired: false,
      });
      setUser(user);
      const next = sanitizeNextPath(searchParams.get('next'), defaultDashboardPath(user.role));
      router.replace(next);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
      } else {
        setServerError('Unable to sign in right now. Please try again.');
      }
    }
  };

  return (
    <div className="bg-surface rounded-lg border border-border-muted p-xl flex flex-col gap-lg">
      <div className="flex flex-col gap-xs">
        <h1 className="font-headline text-headline-lg text-on-surface">Sign in to Learnix</h1>
        <p className="font-body text-body-md text-muted-stone">
          Enter your email and password to continue learning or teaching.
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
        <FormField label="Email address" htmlFor="login-email" error={errors.email?.message}>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            hasError={Boolean(errors.email)}
            {...register('email')}
          />
        </FormField>

        <FormField label="Password" htmlFor="login-password" error={errors.password?.message}>
          <div className="relative flex items-center">
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              hasError={Boolean(errors.password)}
              className="pr-10"
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 text-muted-stone hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </FormField>

        <Button type="submit" disabled={isSubmitting} className="w-full mt-xs">
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </Button>
      </form>

      <p className="font-body text-body-md text-muted-stone text-center pt-sm border-t border-border-muted">
        New to Learnix?
        <Link
          href="/register"
          className="font-label text-label-md text-primary hover:text-primary-hover ml-xs"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
