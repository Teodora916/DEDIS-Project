import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AlertTriangle, Eye, EyeOff, Package, Pencil, Plus, Search, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/shared/Pagination';
import { ProductImage } from '@/components/shop/ProductImage';
import { NativeSelect, Checkbox } from '@/components/admin/fields';
import { StockDialog, type StockTarget } from '@/components/admin/StockDialog';
import { invalidateCatalogue } from '@/components/admin/catalogueQueries';
import { adminApi, type AdminProductRowDto, type ProductStatusFilter } from '@/api/admin';
import { cn, formatNumber, formatRSD } from '@/lib/utils';

const PAGE_SIZE = 20;
const STATUSES: ProductStatusFilter[] = ['all', 'active', 'inactive'];

/** Product list of the admin (FR-13): filters live in the URL, so a filtered view can be reloaded or shared. */
export function AdminProductsPage() {
  const { t } = useTranslation('admin');
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();

  const page = Math.max(1, Number(params.get('page')) || 1);
  const search = params.get('search') ?? '';
  const categoryId = params.get('category') ?? '';
  const status = (STATUSES as string[]).includes(params.get('status') ?? '') ? (params.get('status') as ProductStatusFilter) : 'all';
  const lowStock = params.get('lowStock') === '1';

  const [searchText, setSearchText] = useState(search);
  const [stockTarget, setStockTarget] = useState<StockTarget | null>(null);

  /** Changes one filter and goes back to the first page. */
  const setFilter = (key: string, value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'page') next.delete('page');
        return next;
      },
      { replace: key !== 'page' },
    );

  // Search after a short pause in typing
  useEffect(() => {
    if (searchText.trim() === search) return;
    const timer = setTimeout(() => setFilter('search', searchText.trim()), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setFilter is recreated on every render
  }, [searchText, search]);

  const query = { page, pageSize: PAGE_SIZE, search, categoryId, status, lowStock };
  const products = useQuery({
    queryKey: ['admin', 'products', query],
    queryFn: () => adminApi.products(query),
    placeholderData: keepPreviousData,
  });
  const categories = useQuery({ queryKey: ['admin', 'categories'], queryFn: adminApi.categories });

  const setActive = useMutation({
    mutationFn: ({ product, isActive }: { product: AdminProductRowDto; isActive: boolean }) =>
      adminApi.setProductActive(product.id, isActive),
    onSuccess: (updated, { product, isActive }) => {
      void invalidateCatalogue(queryClient);
      if (isActive) {
        toast.success(t('products.shownToast', { name: updated.name }));
      } else {
        toast.success(t('products.hiddenToast', { name: updated.name }), {
          action: { label: t('products.undo'), onClick: () => setActive.mutate({ product, isActive: true }) },
        });
      }
    },
  });

  const data = products.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-text-primary">{t('products.title')}</h1>
          <p className="text-text-muted mt-1">{t('products.subtitle')}</p>
        </div>
        <Button asChild>
          <Link to="/admin/products/new">
            <Plus className="w-4 h-4 mr-2" />
            {t('products.new')}
          </Link>
        </Button>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" aria-hidden="true" />
            <Input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t('products.search')}
              aria-label={t('products.search')}
              className="pl-9"
            />
          </div>
          <NativeSelect
            value={categoryId}
            onChange={(e) => setFilter('category', e.target.value)}
            aria-label={t('products.columns.category')}
            className="lg:w-52"
          >
            <option value="">{t('products.allCategories')}</option>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            value={status}
            onChange={(e) => setFilter('status', e.target.value === 'all' ? '' : e.target.value)}
            aria-label={t('products.statusFilter')}
            className="lg:w-36"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`products.status.${s}`)}
              </option>
            ))}
          </NativeSelect>
          <Checkbox
            id="low-stock-only"
            label={t('products.lowStockOnly')}
            checked={lowStock}
            onChange={(e) => setFilter('lowStock', e.target.checked ? '1' : '')}
            className="whitespace-nowrap"
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="px-6 py-3 border-b border-surface-border text-sm text-text-muted" aria-live="polite">
            {data ? t('products.count', { count: data.totalCount }) : t('common.loading')}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-text-muted border-b border-surface-border">
                  <th scope="col" className="px-6 py-3 font-medium">{t('products.columns.product')}</th>
                  <th scope="col" className="px-3 py-3 font-medium hidden md:table-cell">{t('products.columns.category')}</th>
                  <th scope="col" className="px-3 py-3 font-medium text-right">{t('products.columns.price')}</th>
                  <th scope="col" className="px-3 py-3 font-medium text-right">{t('products.columns.stock')}</th>
                  <th scope="col" className="px-3 py-3 font-medium">{t('products.columns.status')}</th>
                  <th scope="col" className="px-6 py-3 font-medium text-right">
                    <span className="sr-only">{t('common.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className={cn(products.isPlaceholderData && 'opacity-60')}>
                {!data &&
                  Array.from({ length: 5 }, (_, i) => (
                    <tr key={i} className="border-b border-surface-border">
                      <td colSpan={6} className="px-6 py-4">
                        <div className="h-10 bg-surface-subtle rounded-lg animate-pulse" />
                      </td>
                    </tr>
                  ))}
                {data?.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-text-muted">
                      <Package className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      {t('products.empty')}
                    </td>
                  </tr>
                )}
                {data?.items.map((p) => (
                  <tr key={p.id} className={cn('border-b border-surface-border last:border-0', !p.isActive && 'bg-surface-subtle/50')}>
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 shrink-0 rounded-lg bg-surface-subtle overflow-hidden">
                          <ProductImage src={p.imageUrl} alt="" className="w-full h-full" />
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={`/admin/products/${p.id}`}
                            className={cn('font-medium hover:text-primary line-clamp-1', p.isActive ? 'text-text-primary' : 'text-text-muted')}
                          >
                            {p.name}
                          </Link>
                          <div className="flex items-center gap-2 text-xs text-text-muted">
                            <span className="font-mono">{p.sku}</span>
                            {p.isFeatured && (
                              <span className="inline-flex items-center gap-0.5 text-primary">
                                <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                                {t('products.featured')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-text-secondary hidden md:table-cell">{p.categoryName}</td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <div className="font-semibold text-text-primary">{formatRSD(p.price)}</div>
                      {p.compareAtPrice && <div className="text-xs text-text-muted line-through">{formatRSD(p.compareAtPrice)}</div>}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 font-semibold tabular-nums',
                          p.stockQuantity === 0 ? 'text-red-600' : p.isLowStock ? 'text-orange-600' : 'text-text-primary',
                        )}
                      >
                        {p.isLowStock && <AlertTriangle className="w-3.5 h-3.5" aria-label={t('products.low')} />}
                        {formatNumber(p.stockQuantity)}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
                          p.isActive ? 'bg-primary/10 text-primary' : 'bg-surface-border text-text-secondary',
                        )}
                      >
                        {p.isActive ? <Eye className="w-3 h-3" aria-hidden="true" /> : <EyeOff className="w-3 h-3" aria-hidden="true" />}
                        {p.isActive ? t('products.visible') : t('products.hidden')}
                      </span>
                    </td>
                    <td className="px-6 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setStockTarget({ id: p.id, name: p.name, stockQuantity: p.stockQuantity, lowStockThreshold: p.lowStockThreshold })
                          }
                        >
                          {t('products.actions.stock')}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-16"
                          disabled={setActive.isPending && setActive.variables?.product.id === p.id}
                          onClick={() => setActive.mutate({ product: p, isActive: !p.isActive })}
                        >
                          {p.isActive ? t('products.actions.hide') : t('products.actions.show')}
                        </Button>
                        <Button variant="ghost" size="sm" asChild>
                          <Link to={`/admin/products/${p.id}`} aria-label={t('products.actions.edit', { name: p.name })}>
                            <Pencil className="w-4 h-4" />
                          </Link>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {data && <Pagination page={page} totalPages={data.totalPages} onPageChange={(p) => setFilter('page', String(p))} />}

      <StockDialog product={stockTarget} onClose={() => setStockTarget(null)} />
    </div>
  );
}
