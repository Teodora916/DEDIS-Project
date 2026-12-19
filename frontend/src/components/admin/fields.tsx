import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  /** Already translated error text */
  error?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

/** Label, control, then the error (or the hint). The control should set aria-describedby={`${id}-help`}. */
export function Field({ id, label, hint, error, required, className, children }: FieldProps) {
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-text-primary mb-1.5">
        {label}
        {required && <span className="text-red-500 ml-0.5" aria-hidden="true">*</span>}
      </label>
      {children}
      {(error || hint) && (
        <p id={`${id}-help`} className={cn('text-xs mt-1', error ? 'text-red-600' : 'text-text-muted')}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

/** Native select styled like the inputs; works with react-hook-form's register. */
export const NativeSelect = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean }>(
  ({ className, error, children, ...props }, ref) => (
    <div className="relative">
      <select
        ref={ref}
        className={cn(
          'h-10 w-full appearance-none rounded-md border border-surface-border bg-surface-card pl-3 pr-9 text-sm text-text-primary outline-none transition-colors focus-visible:border-primary disabled:opacity-50',
          error && 'border-red-500',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" aria-hidden="true" />
    </div>
  ),
);
NativeSelect.displayName = 'NativeSelect';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean }>(
  ({ className, error, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'w-full rounded-md border border-surface-border bg-surface-card px-3 py-2 text-sm text-text-primary outline-none transition-colors placeholder:text-text-muted focus-visible:border-primary resize-y',
        error && 'border-red-500',
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';

export const Checkbox = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { label: string }>(
  ({ label, className, id, ...props }, ref) => (
    <label htmlFor={id} className={cn('inline-flex items-center gap-2.5 text-sm text-text-primary cursor-pointer select-none', className)}>
      <input ref={ref} id={id} type="checkbox" className="w-4 h-4 rounded accent-primary" {...props} />
      {label}
    </label>
  ),
);
Checkbox.displayName = 'Checkbox';
