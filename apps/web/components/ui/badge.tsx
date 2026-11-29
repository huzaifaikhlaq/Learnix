import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/format';

export type BadgeVariant = 'status' | 'success' | 'warning' | 'error' | 'neutral';

const styles: Record<BadgeVariant, string> = {
  status: 'bg-sage text-on-sage',
  success: 'bg-success-container text-on-success-container',
  warning: 'bg-warning-container text-on-warning-container',
  error: 'bg-error-container text-on-error-container',
  neutral: 'bg-surface-subtle text-on-surface-subtle',
};

export function Badge({
  variant = 'neutral',
  className,
  children,
}: {
  variant?: BadgeVariant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-xs px-sm py-xs rounded font-label text-label-sm whitespace-nowrap',
        styles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
