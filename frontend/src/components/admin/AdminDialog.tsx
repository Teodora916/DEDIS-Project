import type { ReactNode } from 'react';
import { Dialog } from 'radix-ui';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AdminDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Modal of the admin panel (Radix Dialog: focus trap, Escape and click outside close it). */
export function AdminDialog({ open, onOpenChange, title, description, children, className }: AdminDialogProps) {
  const { t } = useTranslation('admin');
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
        <Dialog.Content
          className={cn(
            'fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2',
            'max-h-[90vh] overflow-y-auto rounded-2xl border border-surface-border bg-surface-card p-6 shadow-2xl',
            className,
          )}
          // Without a description Radix warns; the title alone describes these dialogs
          {...(description ? {} : { 'aria-describedby': undefined })}
        >
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <Dialog.Title className="text-xl font-bold text-text-primary">{title}</Dialog.Title>
              {description && <Dialog.Description className="text-sm text-text-muted mt-1">{description}</Dialog.Description>}
            </div>
            <Dialog.Close className="text-text-muted hover:text-text-primary rounded-md p-1 -m-1" aria-label={t('common.cancel')}>
              <X className="w-5 h-5" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
