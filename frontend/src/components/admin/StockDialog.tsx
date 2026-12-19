import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { adminApi } from '@/api/admin';
import { cn, formatNumber } from '@/lib/utils';
import { AdminDialog } from './AdminDialog';
import { invalidateCatalogue } from './catalogueQueries';

export interface StockTarget {
  id: string;
  name: string;
  stockQuantity: number;
  lowStockThreshold: number;
}

/**
 * Received goods (+) or written-off stock (-). The server applies the change in one UPDATE, so a sale that happens
 * meanwhile is not overwritten.
 */
export function StockDialog({ product, onClose }: { product: StockTarget | null; onClose: () => void }) {
  const { t } = useTranslation('admin');
  return (
    <AdminDialog open={product !== null} onOpenChange={(open) => !open && onClose()} title={t('products.stock.title')} description={product?.name}>
      {/* Keyed so the change starts at zero for every product */}
      {product && <StockForm key={product.id} product={product} onDone={onClose} />}
    </AdminDialog>
  );
}

function StockForm({ product, onDone }: { product: StockTarget; onDone: () => void }) {
  const { t } = useTranslation('admin');
  const queryClient = useQueryClient();
  const [text, setText] = useState('0');

  const change = /^[+-]?\d+$/.test(text.trim()) ? Number(text.trim()) : NaN;
  const next = product.stockQuantity + (Number.isNaN(change) ? 0 : change);
  const error = Number.isNaN(change) ? t('validation.integer') : next < 0 ? t('products.stock.belowZero') : null;

  const save = useMutation({
    mutationFn: () => adminApi.adjustStock(product.id, change),
    onSuccess: (result) => {
      toast.success(t('products.stock.saved', { name: product.name, count: result.stockQuantity }));
      void invalidateCatalogue(queryClient);
      onDone();
    },
  });

  const step = (delta: number) => setText(String((Number.isNaN(change) ? 0 : change) + delta));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (error) return;
        if (change === 0) {
          toast.error(t('products.stock.notZero'));
          return;
        }
        save.mutate();
      }}
      className="flex flex-col gap-5"
    >
      <div className="grid grid-cols-2 gap-3 text-center">
        <div className="rounded-xl bg-surface-subtle p-3">
          <div className="text-xs text-text-muted">{t('products.stock.current')}</div>
          <div className="text-2xl font-bold text-text-primary">{formatNumber(product.stockQuantity)}</div>
        </div>
        <div className="rounded-xl bg-surface-subtle p-3">
          <div className="text-xs text-text-muted">{t('products.stock.newStock')}</div>
          <div className={cn('text-2xl font-bold', next < 0 ? 'text-red-600' : 'text-text-primary')}>{formatNumber(next)}</div>
        </div>
      </div>

      <div>
        <label htmlFor="stock-change" className="block text-sm font-medium text-text-primary mb-1.5">
          {t('products.stock.change')}
        </label>
        <div className="flex items-center gap-2">
          <Button type="button" variant="secondary" size="icon" onClick={() => step(-1)} aria-label="-1">
            <Minus className="w-4 h-4" />
          </Button>
          <Input
            id="stock-change"
            inputMode="numeric"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={(e) => e.target.select()}
            error={!!error}
            aria-invalid={!!error}
            aria-describedby="stock-change-hint"
            className="text-center text-lg font-semibold"
            autoFocus
          />
          <Button type="button" variant="secondary" size="icon" onClick={() => step(1)} aria-label="+1">
            <Plus className="w-4 h-4" />
          </Button>
        </div>
        <p id="stock-change-hint" className={cn('text-xs mt-1.5', error ? 'text-red-600' : 'text-text-muted')} role={error ? 'alert' : undefined}>
          {error ?? t('products.stock.changeHint')}
        </p>
        {!error && change !== 0 && next <= product.lowStockThreshold && (
          <p className="text-xs mt-1 text-orange-600">{t('products.stock.lowAfter', { threshold: product.lowStockThreshold })}</p>
        )}
      </div>

      <div className="flex gap-3">
        <Button type="button" variant="secondary" className="flex-1" onClick={onDone}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" className="flex-1" isLoading={save.isPending} disabled={!!error}>
          {t('products.stock.save')}
        </Button>
      </div>
    </form>
  );
}
