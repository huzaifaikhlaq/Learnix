import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/utils/format';

export const inputBaseClasses =
  'w-full min-h-[40px] px-md py-sm rounded bg-surface text-on-surface placeholder:text-muted-stone border border-border-muted focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none text-body-md transition-colors duration-state-change disabled:bg-surface-subtle disabled:cursor-not-allowed';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }>(
  ({ className, hasError, ...props }, ref) => (
    <input
      ref={ref}
      aria-invalid={hasError ? 'true' : undefined}
      className={cn(
        inputBaseClasses,
        hasError && 'border-error focus:border-error focus:ring-error',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { hasError?: boolean }
>(({ className, hasError, ...props }, ref) => (
  <textarea
    ref={ref}
    aria-invalid={hasError ? 'true' : undefined}
    className={cn(
      'w-full px-md py-sm rounded bg-surface text-on-surface placeholder:text-muted-stone border border-border-muted focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none text-body-md transition-colors duration-state-change disabled:bg-surface-subtle',
      hasError && 'border-error focus:border-error focus:ring-error',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement> & { hasError?: boolean }
>(({ className, hasError, ...props }, ref) => (
  <select
    ref={ref}
    aria-invalid={hasError ? 'true' : undefined}
    className={cn(
      inputBaseClasses,
      hasError && 'border-error focus:border-error focus:ring-error',
      className,
    )}
    {...props}
  />
));
Select.displayName = 'Select';

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-xs">
      <label htmlFor={htmlFor} className="font-label text-label-md text-on-surface">
        {label}
      </label>
      {children}
      {error ? (
        <span role="alert" className="font-body text-label-sm text-error">
          {error}
        </span>
      ) : hint ? (
        <span className="font-body text-label-sm text-muted-stone">{hint}</span>
      ) : null}
    </div>
  );
}
