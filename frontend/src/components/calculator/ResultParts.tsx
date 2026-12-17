import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { CheckCircle2, Clock, Download, Leaf, Lightbulb, LogIn, PiggyBank, Save, ShoppingCart, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CountUpNumber } from '@/components/ui/CountUpNumber';
import type { BillComparisonDto, YearlyProjectionDto } from '@/api/calculator';
import { usePaybackLabel } from './calculatorHelpers';
import type { ProductListDto } from '@/api/products';
import { useCartStore } from '@/stores/cartStore';
import { useAuthStore } from '@/stores/authStore';
import { getLocale } from '@/i18n/config';
import { formatKwh, formatNumber, formatRSD } from '@/lib/utils';

interface KpiProps {
  annualSavingsRsd: number;
  annualSavingsKwh: number;
  paybackMonths: number;
  co2Kg: number;
  investmentRsd: number;
}

export function ResultKpis({ annualSavingsRsd, annualSavingsKwh, paybackMonths, co2Kg, investmentRsd }: KpiProps) {
  const { t } = useTranslation('calculator');
  const payback = usePaybackLabel();

  return (
    <div className="grid grid-cols-2 gap-4">
      <Card variant="stat">
        <CardContent className="p-5">
          <div className="text-sm font-semibold text-text-muted mb-1 flex items-center gap-2">
            <PiggyBank className="w-4 h-4" /> {t('results.annualSavings')}
          </div>
          <div className="text-2xl lg:text-3xl font-display font-bold text-primary">
            <CountUpNumber value={annualSavingsRsd} format="rsd" />
          </div>
          <div className="text-xs text-text-secondary mt-1">
            {t('results.monthlySavings', { amount: formatRSD(annualSavingsRsd / 12) })}
          </div>
        </CardContent>
      </Card>
      <Card className="border-t-4 border-t-accent">
        <CardContent className="p-5">
          <div className="text-sm font-semibold text-text-muted mb-1 flex items-center gap-2">
            <Zap className="w-4 h-4" /> {t('results.kwhSaved')}
          </div>
          <div className="text-2xl lg:text-3xl font-display font-bold text-accent">
            <CountUpNumber value={annualSavingsKwh} format="kwh" />
          </div>
          <div className="text-xs text-text-secondary mt-1">{t('results.perYear')}</div>
        </CardContent>
      </Card>
      <Card className="border-t-4 border-t-amber-500">
        <CardContent className="p-5">
          <div className="text-sm font-semibold text-text-muted mb-1 flex items-center gap-2">
            <Clock className="w-4 h-4" /> {t('results.payback')}
          </div>
          <div className="text-2xl lg:text-3xl font-display font-bold text-amber-500">{payback(paybackMonths)}</div>
          <div className="text-xs text-text-secondary mt-1">
            {t('results.investment')}: {formatRSD(investmentRsd)}
          </div>
        </CardContent>
      </Card>
      <Card className="border-t-4 border-t-emerald-500">
        <CardContent className="p-5">
          <div className="text-sm font-semibold text-text-muted mb-1 flex items-center gap-2">
            <Leaf className="w-4 h-4" /> {t('results.co2')}
          </div>
          <div className="text-2xl lg:text-3xl font-display font-bold text-emerald-500">
            {t('results.co2Unit', { value: formatNumber(co2Kg) })}
          </div>
          <div className="text-xs text-text-secondary mt-1">{t('results.perYear')}</div>
        </CardContent>
      </Card>
    </div>
  );
}

/** The simulated EPS bill before and after: the heart of FR-01. */
export function BillComparison({ bill }: { bill: BillComparisonDto }) {
  const { t } = useTranslation('calculator');
  const rows = [
    { label: t('results.billBefore'), amount: bill.monthlyBillBeforeRsd, kwh: bill.monthlyKwhBefore, zone: bill.zoneBefore },
    { label: t('results.billAfter'), amount: bill.monthlyBillAfterRsd, kwh: bill.monthlyKwhAfter, zone: bill.zoneAfter },
  ];
  return (
    <Card>
      <CardContent className="p-6">
        <h3 className="font-display font-semibold text-lg mb-4">{t('results.bill')}</h3>
        <div className="grid grid-cols-2 gap-4">
          {rows.map((r, i) => (
            <div key={r.label} className="rounded-xl border border-surface-border bg-surface-subtle p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-text-muted">{r.label}</div>
              <div className={`text-2xl font-display font-bold mt-1 ${i === 0 ? 'text-text-primary' : 'text-primary'}`}>
                {formatRSD(r.amount)}
              </div>
              <div className="text-xs text-text-secondary mt-1">
                {t('results.billZone', { zone: t(`billing.zones.${r.zone}`), kwh: formatKwh(r.kwh) })}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function ProjectionChart({ rows }: { rows: YearlyProjectionDto[] }) {
  const { t } = useTranslation('calculator');
  const data = rows.map((p) => ({
    year: p.year,
    without: Math.round(p.cumulativeCostWithout),
    with: Math.round(p.cumulativeCostWith),
  }));

  return (
    <Card>
      <CardContent className="p-6">
        <h3 className="font-display font-semibold text-lg mb-6">{t('results.projection')}</h3>
        <div className="h-64 w-full text-xs">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-surface-border)" />
              <XAxis dataKey="year" stroke="var(--color-text-muted)" />
              <YAxis stroke="var(--color-text-muted)" tickFormatter={(v: number) => formatNumber(v / 1000) + 'k'} />
              <Tooltip
                formatter={(value) => formatRSD(Number(value))}
                labelFormatter={(year) => t('results.year', { year })}
              />
              <Legend />
              <Line type="monotone" dataKey="without" name={t('results.projectionWithout')} stroke="#EF4444" strokeWidth={3} dot={false} />
              <Line type="monotone" dataKey="with" name={t('results.projectionWith')} stroke="#22C55E" strokeWidth={3} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

/** Products matched to the result (FR-03); one click adds them to the cart. */
export function RecommendedProducts({ products }: { products: ProductListDto[] }) {
  const { t } = useTranslation('calculator');
  const addItem = useCartStore((s) => s.addItem);

  if (products.length === 0) return null;

  return (
    <div>
      <h3 className="font-display font-semibold mb-4 text-text-primary">{t('results.recommendations')}</h3>
      <div className="grid grid-cols-2 gap-4">
        {products.map((p) => (
          <div
            key={p.id}
            className="bg-surface-card border border-surface-border rounded-xl p-4 flex flex-col hover:shadow-md transition-shadow"
          >
            <div className="w-full h-24 mb-3 rounded-lg flex items-center justify-center bg-surface-subtle overflow-hidden">
              {p.imageUrl ? (
                <img src={p.imageUrl} alt={p.name} className="w-full h-full object-contain p-2" />
              ) : (
                <Lightbulb className="w-10 h-10 text-primary opacity-50" />
              )}
            </div>
            <span className="font-medium text-sm text-text-primary line-clamp-2 leading-tight">{p.name}</span>
            <div className="mt-auto pt-3 flex justify-between items-center">
              <span className="font-bold text-primary">{formatRSD(p.price)}</span>
              <Button
                size="icon"
                variant="secondary"
                className="h-8 w-8 rounded-lg"
                aria-label={t('results.addToCart')}
                onClick={async () => {
                  const added = await addItem({
                    productId: p.id,
                    name: p.name,
                    price: p.price,
                    quantity: 1,
                    slug: p.slug,
                    imageUrl: p.imageUrl ?? undefined,
                  });
                  if (added) toast.success(t('results.addedToCart', { name: p.name }));
                }}
              >
                <ShoppingCart className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ResultPlaceholder({ loading }: { loading: boolean }) {
  const { t } = useTranslation('calculator');
  if (loading) {
    return (
      <div className="animate-pulse flex flex-col gap-4 h-[600px] border border-surface-border bg-surface-subtle rounded-2xl p-6">
        <div className="grid grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-surface-border rounded-xl" />
          ))}
        </div>
        <div className="flex-1 bg-surface-border rounded-xl mt-4" />
      </div>
    );
  }
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex flex-col items-center justify-center p-12 text-center bg-surface-subtle border border-surface-border rounded-2xl h-[600px]"
    >
      <div className="w-24 h-24 bg-surface-card rounded-full flex items-center justify-center mb-6 shadow-sm">
        <Zap className="w-10 h-10 text-text-muted" />
      </div>
      <h3 className="text-xl font-display font-semibold text-text-primary mb-2">{t('results.emptyTitle')}</h3>
      <p className="text-text-muted">{t('results.emptyText')}</p>
    </motion.div>
  );
}

interface ResultActionsProps {
  savedAt: string | null;
  onSave: () => void;
  saving: boolean;
  onExportPdf: () => void;
  exporting: boolean;
}

/** Save (FR-06) and PDF (FR-07) are for logged-in users; guests get a link to the login page. */
export function ResultActions({ savedAt, onSave, saving, onExportPdf, exporting }: ResultActionsProps) {
  const { t } = useTranslation('calculator');
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { pathname } = useLocation();

  if (!isAuthenticated) {
    return (
      <Link
        to={`/auth/login?next=${encodeURIComponent(pathname)}`}
        className="flex items-center gap-3 rounded-2xl border border-dashed border-surface-border-strong bg-surface-subtle p-4 text-sm text-text-secondary hover:border-primary transition-colors"
      >
        <LogIn className="w-5 h-5 text-primary shrink-0" />
        {t('results.loginToSave')}
      </Link>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
      {savedAt ? (
        <span className="flex items-center gap-2 text-sm text-primary font-medium">
          <CheckCircle2 className="w-4 h-4" />
          {t('results.savedAt', {
            date: new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(savedAt)),
          })}
        </span>
      ) : (
        <Button variant="secondary" onClick={onSave} isLoading={saving} leftIcon={<Save className="w-4 h-4" />}>
          {t('results.save')}
        </Button>
      )}
      <Button variant="ghost" className="sm:ml-auto border border-surface-border" onClick={onExportPdf} isLoading={exporting} leftIcon={<Download className="w-4 h-4" />}>
        {t('results.exportPdf')}
      </Button>
    </div>
  );
}
