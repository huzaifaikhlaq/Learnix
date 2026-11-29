import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils/format';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive';
export type ButtonSize = 'default' | 'sm' | 'icon';

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-on-primary hover:bg-primary-hover focus-visible:ring-primary disabled:bg-primary/40 disabled:cursor-not-allowed',
  secondary:
    'bg-surface text-on-surface border border-border-muted hover:bg-background focus-visible:ring-primary disabled:opacity-50 disabled:cursor-not-allowed',
  tertiary:
    'bg-transparent text-primary hover:bg-sage/60 focus-visible:ring-primary disabled:opacity-50 disabled:cursor-not-allowed',
  destructive:
    'bg-error text-on-error hover:bg-error/90 focus-visible:ring-error disabled:opacity-50 disabled:cursor-not-allowed',
};

const sizeStyles: Record<ButtonSize, string> = {
  default: 'px-md py-sm min-h-[40px] text-label-lg',
  sm: 'px-sm py-xs min-h-[34px] text-label-md',
  icon: 'w-10 h-10 p-0',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'default', type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-sm rounded font-label transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
          variantStyles[variant],
          sizeStyles[size],
          className,
        )}
        {...props}
      />
    );
  },
);

Button.displayName = 'Button';
