import React, { useState, useRef, useEffect, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
}

export interface SelectProps {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: boolean;
  className?: string;
  id?: string;
  'aria-label'?: string;
}

/** Styled single-choice dropdown that matches the input fields. */
export const Select: React.FC<SelectProps> = ({
  options,
  value,
  onChange,
  placeholder,
  error,
  className,
  id,
  'aria-label': ariaLabel,
}) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selectedOption = options.find((o) => o.value === value);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const choose = (v: string) => {
    onChange(v);
    setIsOpen(false);
  };

  return (
    <div className={cn('relative w-full text-sm', className)} ref={containerRef}>
      <div
        id={id}
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-label={ariaLabel}
        className={cn(
          'flex items-center justify-between min-h-10 w-full rounded-md border bg-surface-card px-3 py-2 cursor-pointer transition-all duration-200 outline-none focus-visible:ring-1 focus-visible:ring-primary',
          isOpen ? 'border-primary ring-1 ring-primary' : 'border-surface-border',
          error && 'border-red-500 animate-[shake_0.4s_ease-in-out]',
          !value && 'text-text-muted',
        )}
        onClick={() => setIsOpen(!isOpen)}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen(!isOpen);
          } else if (e.key === 'Escape') {
            setIsOpen(false);
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const i = options.findIndex((o) => o.value === value);
            const next = options[(i + (e.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length];
            if (next) onChange(next.value);
          }
        }}
      >
        <span>{selectedOption ? selectedOption.label : placeholder ?? t('select.placeholder')}</span>
        <ChevronDown className={cn('h-4 w-4 text-text-muted transition-transform duration-200', isOpen && 'rotate-180')} />
      </div>

      {isOpen && (
        <div
          id={listId}
          role="listbox"
          className="absolute z-50 mt-1 w-full rounded-md border border-surface-border bg-surface-card shadow-md max-h-60 overflow-auto animate-in fade-in zoom-in-95"
        >
          {options.length === 0 ? (
            <div className="px-3 py-2 text-text-muted">{t('select.noOptions')}</div>
          ) : (
            options.map((option) => (
              <div
                key={option.value}
                role="option"
                aria-selected={option.value === value}
                className={cn(
                  'flex flex-col px-3 py-2 cursor-pointer hover:bg-surface-subtle transition-colors',
                  option.value === value && 'bg-surface-subtle text-primary font-medium',
                )}
                onClick={() => choose(option.value)}
              >
                <span>{option.label}</span>
                {option.description && <span className="text-xs text-text-muted mt-0.5">{option.description}</span>}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
