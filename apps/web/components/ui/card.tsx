import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/format';

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'bg-surface text-on-surface rounded-md border border-border-muted',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('px-lg py-md border-b border-border-muted', className)}>{children}</div>;
}

export function CardContent({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('p-lg', className)}>{children}</div>;
}
