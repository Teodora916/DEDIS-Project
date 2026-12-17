import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Package, Search, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '@/components/shop/ProductCard';
import { Pagination } from '@/components/shared/Pagination';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { RangeSlider } from '@/components/ui/RangeSlider';
import { PRODUCT_SORTS, productsApi, type ProductFilterParams, type ProductSort } from '@/api/products';
import { categoriesApi, type CategoryDto } from '@/api/categories';
import { formatRSD } from '@/lib/utils';

const PAGE_SIZE = 12;
const PRICE_LIMIT = 100_000; // the slider's top value means "any price"
const PRICE_STEP = 1_000;
const DEBOUNCE_MS = 400;

type DeviceType = 'smart' | 'led' | undefined;

/** Filters live in the URL, so a filtered list can be shared and the back button works. */
function readFilters(params: URLSearchParams) {
  const sort = params.get('sort');
  const type = params.get('type');
  const maxPrice = Number(params.get('maxPrice'));
  return {
    search: params.get('search') ?? '',
    category: params.get('category') ?? undefined,
    sort: (PRODUCT_SORTS as readonly string[]).includes(sort ?? '') ? (sort as ProductSort) : 'featured',
    maxPrice: maxPrice > 0 && maxPrice < PRICE_LIMIT ? maxPrice : PRICE_LIMIT,
    inStock: params.get('inStock') === 'true',
    type: (type === 'smart' || type === 'led' ? type : undefined) as DeviceType,
    page: Math.max(1, Number(params.get('page')) || 1),
  };
}

type Filters = ReturnType<typeof readFilters>;

export function ShopPage() {
  const { t } = useTranslation('shop');
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  /** Changes filters and goes back to page 1, unless the page itself is changed. */
  const update = (patch: Partial<Filters>) => {
    const next = { ...filters, page: 1, ...patch };
    const query = new URLSearchParams();
    if (next.search) query.set('search', next.search);
    if (next.category) query.set('category', next.category);
    if (next.sort !== 'featured') query.set('sort', next.sort);
    if (next.maxPrice < PRICE_LIMIT) query.set('maxPrice', String(next.maxPrice));
    if (next.inStock) query.set('inStock', 'true');
    if (next.type) query.set('type', next.type);
    if (next.page > 1) query.set('page', String(next.page));
    setParams(query, { replace: !('page' in patch) });
  };

  // Typing and dragging update local state at once and the URL after a pause
  const [searchInput, setSearchInput] = useState(filters.search);
  const [priceInput, setPriceInput] = useState(filters.maxPrice);
  const [synced, setSynced] = useState({ search: filters.search, maxPrice: filters.maxPrice });
  if (synced.search !== filters.search || synced.maxPrice !== filters.maxPrice) {
    // The URL changed from outside (reset, back button): show its values
    setSynced({ search: filters.search, maxPrice: filters.maxPrice });
    setSearchInput(filters.search);
    setPriceInput(filters.maxPrice);
  }
  useEffect(() => {
    if (searchInput.trim() === filters.search && priceInput === filters.maxPrice) return;
    const timer = setTimeout(() => update({ search: searchInput.trim(), maxPrice: priceInput }), DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the inputs start a new timer
  }, [searchInput, priceInput]);

  const query: ProductFilterParams = {
    page: filters.page,
    pageSize: PAGE_SIZE,
    search: filters.search || undefined,
    category: filters.category,
    sort: filters.sort,
    maxPrice: filters.maxPrice < PRICE_LIMIT ? filters.maxPrice : undefined,
    inStock: filters.inStock || undefined,
    isSmartDevice: filters.type === undefined ? undefined : filters.type === 'smart',
  };

  const products = useQuery({
    queryKey: ['products', query],
    queryFn: () => productsApi.getProducts(query),
    placeholderData: keepPreviousData,
  });
  const categories = useQuery({ queryKey: ['categories'], queryFn: categoriesApi.getAll, staleTime: 5 * 60 * 1000 });

  const reset = () => setParams(new URLSearchParams());
  const changePage = (page: number) => {
    update({ page });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filterPanel = (
    <FilterPanel
      categories={categories.data ?? []}
      filters={filters}
      priceInput={priceInput}
      onPriceChange={setPriceInput}
      onChange={update}
      onReset={reset}
    />
  );

  const data = products.data;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-text-primary mb-2">{t('title')}</h1>
          <p className="text-text-muted">
            {data ? t('count', { count: data.totalCount }) : t('loading')}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <Input
              type="search"
              aria-label={t('searchPlaceholder')}
              placeholder={t('searchPlaceholder')}
              maxLength={100}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9 w-full"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="lg:hidden flex-1"
              onClick={() => setMobileFiltersOpen(true)}
              leftIcon={<SlidersHorizontal className="w-4 h-4" />}
            >
              {t('filters.title')}
            </Button>
            <div className="w-48">
              <Select
                aria-label={t('sort.label')}
                options={PRODUCT_SORTS.map((s) => ({ value: s, label: t(`sort.${s}`) }))}
                value={filters.sort}
                onChange={(v) => update({ sort: v as ProductSort })}
              />
            </div>
          </div>
        </div>
      </div>

      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={t('filters.title')}>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileFiltersOpen(false)} />
          <div className="relative bg-surface-card w-full max-h-[85vh] rounded-t-2xl p-6 overflow-y-auto">
            <div className="flex justify-between items-center mb-6 pb-2 border-b border-surface-border">
              <h2 className="font-display font-bold text-xl">{t('filters.title')}</h2>
              <Button variant="ghost" size="icon" aria-label={t('filters.close')} onClick={() => setMobileFiltersOpen(false)}>
                <X className="w-5 h-5" />
              </Button>
            </div>
            {filterPanel}
            <Button className="w-full mt-6" onClick={() => setMobileFiltersOpen(false)}>
              {t('filters.apply')}
            </Button>
          </div>
        </div>
      )}

      <div className="flex gap-8 pb-16">
        <aside className="hidden lg:block w-64 shrink-0">
          <div className="sticky top-24">
            <h2 className="font-display font-bold text-lg mb-6 flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5" /> {t('filters.title')}
            </h2>
            {filterPanel}
          </div>
        </aside>

        <div className="flex-1 min-w-0">
          {products.isError ? (
            <EmptyState title={t('error.title')} text={t('error.text')} action={t('error.retry')} onAction={() => products.refetch()} />
          ) : !data ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <ProductSkeleton key={i} />
              ))}
            </div>
          ) : data.items.length === 0 ? (
            <EmptyState title={t('empty.title')} text={t('empty.text')} action={t('filters.reset')} onAction={reset} />
          ) : (
            <>
              <div
                className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6 transition-opacity ${products.isPlaceholderData ? 'opacity-60' : ''}`}
              >
                {data.items.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
              <Pagination className="mt-10" page={data.page} totalPages={data.totalPages} onPageChange={changePage} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface FilterPanelProps {
  categories: CategoryDto[];
  filters: Filters;
  priceInput: number;
  onPriceChange: (value: number) => void;
  onChange: (patch: Partial<Filters>) => void;
  onReset: () => void;
}

function FilterPanel({ categories, filters, priceInput, onPriceChange, onChange, onReset }: FilterPanelProps) {
  const { t } = useTranslation('shop');
  const radio = 'flex items-center gap-2 text-sm text-text-secondary hover:text-primary cursor-pointer';

  return (
    <div className="flex flex-col gap-6">
      <fieldset>
        <legend className="font-semibold mb-2 text-text-primary">{t('filters.categories')}</legend>
        <div className="flex flex-col gap-2">
          <label className={radio}>
            <input type="radio" name="category" className="accent-[var(--color-primary)]" checked={!filters.category} onChange={() => onChange({ category: undefined })} />
            {t('filters.allCategories')}
          </label>
          {categories.map((c) => (
            <label key={c.id} className={radio}>
              <input
                type="radio"
                name="category"
                className="accent-[var(--color-primary)]"
                checked={filters.category === c.slug}
                onChange={() => onChange({ category: c.slug })}
              />
              <span className="flex-1">{c.name}</span>
              <span className="text-xs text-text-muted">{c.productCount}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <div className="flex justify-between items-center mb-3">
          <span className="font-semibold text-text-primary">{t('filters.maxPrice')}</span>
          <span className="text-xs font-medium text-primary">
            {priceInput >= PRICE_LIMIT ? t('filters.anyPrice') : formatRSD(priceInput)}
          </span>
        </div>
        <RangeSlider label={t('filters.maxPrice')} min={PRICE_STEP} max={PRICE_LIMIT} step={PRICE_STEP} value={priceInput} onChange={onPriceChange} />
      </div>

      <fieldset>
        <legend className="font-semibold mb-2 text-text-primary">{t('filters.type')}</legend>
        <div className="flex flex-col gap-2">
          {([undefined, 'smart', 'led'] as const).map((type) => (
            <label key={type ?? 'all'} className={radio}>
              <input
                type="radio"
                name="deviceType"
                className="accent-[var(--color-primary)]"
                checked={filters.type === type}
                onChange={() => onChange({ type })}
              />
              {t(`filters.types.${type ?? 'all'}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <label className={radio}>
        <input
          type="checkbox"
          className="accent-[var(--color-primary)]"
          checked={filters.inStock}
          onChange={(e) => onChange({ inStock: e.target.checked })}
        />
        {t('filters.inStock')}
      </label>

      <Button variant="secondary" className="w-full" onClick={onReset}>
        {t('filters.reset')}
      </Button>
    </div>
  );
}

function ProductSkeleton() {
  return (
    <div className="rounded-2xl border border-surface-border bg-surface-card overflow-hidden animate-pulse">
      <div className="aspect-square bg-surface-subtle" />
      <div className="p-4 space-y-3">
        <div className="h-3 bg-surface-subtle rounded-full w-3/4" />
        <div className="h-3 bg-surface-subtle rounded-full w-1/2" />
        <div className="h-4 bg-surface-subtle rounded-full w-1/3 mt-4" />
      </div>
    </div>
  );
}

function EmptyState({ title, text, action, onAction }: { title: string; text: string; action: string; onAction: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <Package className="w-16 h-16 text-text-muted mb-4" />
      <h2 className="text-xl font-semibold text-text-primary mb-2">{title}</h2>
      <p className="text-text-muted mb-6">{text}</p>
      <Button variant="secondary" onClick={onAction}>
        {action}
      </Button>
    </div>
  );
}
