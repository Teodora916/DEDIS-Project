import { useTranslation } from 'react-i18next';
import { CheckCircle2, Clock, CreditCard, Package, RotateCcw, Truck, XCircle, type LucideIcon } from 'lucide-react';
import type { OrderStatus } from '@/api/orders';
import { cn } from '@/lib/utils';

const STYLES: Record<OrderStatus, { icon: LucideIcon; className: string }> = {
  Pending: { icon: Clock, className: 'text-amber-600 bg-amber-500/10 border-amber-500/30' },
  Paid: { icon: CreditCard, className: 'text-accent bg-accent/10 border-accent/30' },
  Processing: { icon: Package, className: 'text-blue-600 bg-blue-500/10 border-blue-500/30' },
  Shipped: { icon: Truck, className: 'text-indigo-600 bg-indigo-500/10 border-indigo-500/30' },
  Delivered: { icon: CheckCircle2, className: 'text-emerald-600 bg-emerald-500/10 border-emerald-500/30' },
  Completed: { icon: CheckCircle2, className: 'text-emerald-700 bg-emerald-500/10 border-emerald-500/30' },
  Cancelled: { icon: XCircle, className: 'text-red-600 bg-red-500/10 border-red-500/30' },
  Refunded: { icon: RotateCcw, className: 'text-text-secondary bg-surface-subtle border-surface-border' },
};

export function OrderStatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  const { t } = useTranslation('orders');
  const { icon: Icon, className: colors } = STYLES[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap',
        colors,
        className,
      )}
    >
      <Icon className="w-3.5 h-3.5" />
      {t(`status.${status}`)}
    </span>
  );
}
