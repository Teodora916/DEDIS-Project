import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFieldArray, useForm, useWatch, type FieldError } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ArrowLeft, ExternalLink, Eye, EyeOff, PackageX, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ProductImage } from '@/components/shop/ProductImage';
import { Checkbox, Field, NativeSelect, Textarea } from '@/components/admin/fields';
import { StockDialog } from '@/components/admin/StockDialog';
import { invalidateCatalogue } from '@/components/admin/catalogueQueries';
import {
  adminApi,
  BULB_TYPES,
  SMART_HOME_CATEGORIES,
  SMART_PROTOCOLS,
  type AdminCategoryDto,
  type AdminProductDto,
} from '@/api/admin';
import { cn, formatNumber } from '@/lib/utils';
import {
  emptyProductForm,
  productSchema,
  toProductDto,
  toProductForm,
  type AdminValidationKey,
  type ProductFormValues,
} from './productValidation';

/** /admin/products/new and /admin/products/:id (FR-14). */
export function AdminProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation('admin');
  const categories = useQuery({ queryKey: ['admin', 'categories'], queryFn: adminApi.categories });
  const product = useQuery({
    queryKey: ['admin', 'product', id],
    queryFn: () => adminApi.product(id!),
    enabled: !!id,
    retry: false,
  });

  const header = (
    <Link to="/admin/products" className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-primary">
      <ArrowLeft className="w-3.5 h-3.5" /> {t('products.form.back')}
    </Link>
  );

  if (id && product.isError) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Card>
          <CardContent className="p-12 text-center text-text-muted">
            <PackageX className="w-10 h-10 mx-auto mb-3 opacity-60" />
            {t('products.form.notFound')}
          </CardContent>
        </Card>
      </div>
    );
  }

  if ((id && !product.data) || !categories.data) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <div className="h-96 rounded-2xl bg-surface-subtle animate-pulse" />
      </div>
    );
  }

  // Keyed by product, so the form starts from the loaded values; later refetches (stock) do not reset edits
  return <ProductForm key={id ?? 'new'} product={product.data ?? null} categories={categories.data} header={header} />;
}

interface ProductFormProps {
  product: AdminProductDto | null;
  categories: AdminCategoryDto[];
  header: ReactNode;
}

function ProductForm({ product, categories, header }: ProductFormProps) {
  const { t } = useTranslation('admin');
  const { t: tc } = useTranslation('calculator');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [stockOpen, setStockOpen] = useState(false);
  const isNew = product === null;

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: product ? toProductForm(product) : emptyProductForm,
  });
  const images = useFieldArray({ control, name: 'imageUrls' });
  const specs = useFieldArray({ control, name: 'specifications' });

  const save = useMutation({
    mutationFn: (values: ProductFormValues) => {
      const { stockQuantity, ...dto } = toProductDto(values);
      return product ? adminApi.updateProduct(product.id, dto) : adminApi.createProduct({ ...dto, stockQuantity });
    },
    onSuccess: (saved) => {
      void invalidateCatalogue(queryClient);
      if (isNew) {
        toast.success(t('products.form.created', { name: saved.name }));
        navigate(`/admin/products/${saved.id}`, { replace: true });
      } else {
        toast.success(t('products.form.saved', { name: saved.name }));
        queryClient.setQueryData(['admin', 'product', saved.id], saved);
        reset(toProductForm(saved));
      }
    },
  });

  const setActive = useMutation({
    mutationFn: (isActive: boolean) => adminApi.setProductActive(product!.id, isActive),
    onSuccess: (saved) => {
      queryClient.setQueryData(['admin', 'product', saved.id], saved);
      void invalidateCatalogue(queryClient);
      toast.success(t(saved.isActive ? 'products.shownToast' : 'products.hiddenToast', { name: saved.name }));
    },
  });

  /** Translated message of a field error, for Field. */
  const err = (e?: FieldError) => (e?.message ? t(e.message as AdminValidationKey) : undefined);
  /** Accessibility attributes linking a control with its error/hint. */
  const aria = (id: string, e?: FieldError) => ({ id, 'aria-invalid': !!e, 'aria-describedby': `${id}-help` });

  const isSmart = useWatch({ control, name: 'isSmartDevice' });
  const imageValues = useWatch({ control, name: 'imageUrls' });

  return (
    <form onSubmit={handleSubmit((values) => save.mutate(values))} className="flex flex-col gap-6" noValidate>
      {header}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-display font-bold text-text-primary">
            {isNew ? t('products.form.newTitle') : t('products.form.editTitle')}
          </h1>
          {product && (
            <p className="text-sm text-text-muted mt-1 font-mono break-all">{t('products.form.slug', { slug: product.slug })}</p>
          )}
        </div>
        {product && (
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium',
                product.isActive ? 'bg-primary/10 text-primary' : 'bg-surface-border text-text-secondary',
              )}
            >
              {product.isActive ? <Eye className="w-4 h-4" aria-hidden="true" /> : <EyeOff className="w-4 h-4" aria-hidden="true" />}
              {product.isActive ? t('products.form.fields.visibleInShop') : t('products.form.fields.hiddenFromShop')}
            </span>
            <Button type="button" variant="secondary" size="sm" isLoading={setActive.isPending} onClick={() => setActive.mutate(!product.isActive)}>
              {product.isActive ? t('products.form.fields.hide') : t('products.form.fields.show')}
            </Button>
            {product.isActive && (
              <Button type="button" variant="ghost" size="sm" asChild>
                <a href={`/shop/${product.slug}`} target="_blank" rel="noreferrer">
                  <ExternalLink className="w-4 h-4 mr-1.5" />
                  {t('products.form.viewInShop')}
                </a>
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 flex flex-col gap-6">
          <Section title={t('products.form.sections.basics')}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field id="name" label={t('products.form.fields.name')} error={err(errors.name)} required className="sm:col-span-2">
                <Input {...register('name')} {...aria('name', errors.name)} error={!!errors.name} />
              </Field>
              <Field id="sku" label={t('products.form.fields.sku')} error={err(errors.sku)} required>
                <Input {...register('sku')} {...aria('sku', errors.sku)} error={!!errors.sku} className="font-mono" />
              </Field>
              <Field id="brand" label={t('products.form.fields.brand')} error={err(errors.brand)}>
                <Input {...register('brand')} {...aria('brand', errors.brand)} error={!!errors.brand} />
              </Field>
              <Field id="categoryId" label={t('products.form.fields.category')} error={err(errors.categoryId)} required className="sm:col-span-2">
                <NativeSelect {...register('categoryId')} {...aria('categoryId', errors.categoryId)} error={!!errors.categoryId}>
                  <option value="">{t('products.form.fields.selectCategory')}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field
                id="shortDescription"
                label={t('products.form.fields.shortDescription')}
                hint={t('products.form.fields.shortDescriptionHint')}
                error={err(errors.shortDescription)}
                className="sm:col-span-2"
              >
                <Input {...register('shortDescription')} {...aria('shortDescription', errors.shortDescription)} error={!!errors.shortDescription} />
              </Field>
              <Field id="description" label={t('products.form.fields.description')} error={err(errors.description)} required className="sm:col-span-2">
                <Textarea rows={6} {...register('description')} {...aria('description', errors.description)} error={!!errors.description} />
              </Field>
            </div>
          </Section>

          <Section title={t('products.form.sections.images')} note={t('products.form.fields.imagesHint')}>
            <ul className="flex flex-col gap-3">
              {images.fields.map((field, i) => {
                const e = errors.imageUrls?.[i]?.value;
                const id = `image-${i}`;
                return (
                  <li key={field.id} className="flex items-start gap-3">
                    <div className="w-12 h-12 shrink-0 rounded-lg bg-surface-subtle overflow-hidden">
                      <ImagePreview url={imageValues[i]?.value ?? ''} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <label htmlFor={id} className="sr-only">
                        {t('products.form.fields.imageUrl')} {i + 1}
                      </label>
                      <Input
                        {...register(`imageUrls.${i}.value`)}
                        {...aria(id, e)}
                        error={!!e}
                        placeholder="https://"
                      />
                      {e && (
                        <p id={`${id}-help`} className="text-xs mt-1 text-red-600">
                          {err(e)}
                        </p>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => images.remove(i)}
                      aria-label={t('products.form.fields.removeImage', { index: i + 1 })}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </li>
                );
              })}
            </ul>
            {images.fields.length < 10 && (
              <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => images.append({ value: '' })}>
                <Plus className="w-4 h-4 mr-1.5" />
                {t('products.form.fields.addImage')}
              </Button>
            )}
          </Section>

          <Section title={t('products.form.sections.specs')} note={t('products.form.fields.specsHint')}>
            {specs.fields.length > 0 && (
              <ul className="flex flex-col gap-3">
                {specs.fields.map((field, i) => {
                  const ke = errors.specifications?.[i]?.key;
                  const ve = errors.specifications?.[i]?.value;
                  return (
                    <li key={field.id} className="grid grid-cols-[1fr_1fr_auto] gap-3 items-start">
                      <div>
                        <Input
                          {...register(`specifications.${i}.key`)}
                          placeholder={t('products.form.fields.specKey')}
                          aria-label={`${t('products.form.fields.specKey')} ${i + 1}`}
                          aria-invalid={!!ke}
                          error={!!ke}
                        />
                        {ke && <p className="text-xs mt-1 text-red-600">{err(ke)}</p>}
                      </div>
                      <div>
                        <Input
                          {...register(`specifications.${i}.value`)}
                          placeholder={t('products.form.fields.specValue')}
                          aria-label={`${t('products.form.fields.specValue')} ${i + 1}`}
                          aria-invalid={!!ve}
                          error={!!ve}
                        />
                        {ve && <p className="text-xs mt-1 text-red-600">{err(ve)}</p>}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => specs.remove(i)}
                        aria-label={t('products.form.fields.removeSpec', { index: i + 1 })}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
            {specs.fields.length < 30 && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className={cn(specs.fields.length > 0 && 'mt-3')}
                onClick={() => specs.append({ key: '', value: '' })}
              >
                <Plus className="w-4 h-4 mr-1.5" />
                {t('products.form.fields.addSpec')}
              </Button>
            )}
          </Section>

          <Section title={t('products.form.sections.led')} note={t('products.form.sections.ledNote')}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field id="bulbType" label={t('products.form.fields.bulbType')} className="sm:col-span-2">
                <NativeSelect {...register('bulbType')} {...aria('bulbType')}>
                  <option value="">{t('products.form.fields.notABulb')}</option>
                  {BULB_TYPES.map((b) => (
                    <option key={b} value={b}>
                      {tc(`bulbTypes.${b}`)}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field id="socketType" label={t('products.form.fields.socketType')} error={err(errors.socketType)}>
                <Input {...register('socketType')} {...aria('socketType', errors.socketType)} error={!!errors.socketType} placeholder="E27" />
              </Field>
              <NumberField id="wattageOld" label={t('products.form.fields.wattageOld')} error={err(errors.wattageOld)} register={register} />
              <NumberField id="wattageLed" label={t('products.form.fields.wattageLed')} error={err(errors.wattageLed)} register={register} />
              <NumberField id="luminousFlux" label={t('products.form.fields.luminousFlux')} error={err(errors.luminousFlux)} register={register} />
              <NumberField
                id="colorTemperature"
                label={t('products.form.fields.colorTemperature')}
                hint={t('products.form.fields.colorTemperatureHint')}
                error={err(errors.colorTemperature)}
                register={register}
              />
              <NumberField id="cri" label={t('products.form.fields.cri')} error={err(errors.cri)} register={register} />
              <div className="flex items-end pb-2.5">
                <Checkbox id="isDimmable" label={t('products.form.fields.isDimmable')} {...register('isDimmable')} />
              </div>
            </div>
          </Section>

          <Section title={t('products.form.sections.smart')} note={t('products.form.sections.smartNote')}>
            <Checkbox id="isSmartDevice" label={t('products.form.fields.isSmartDevice')} {...register('isSmartDevice')} />
            {isSmart && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
                <Field id="smartHomeCategory" label={t('products.form.fields.smartHomeCategory')} error={err(errors.smartHomeCategory)} required>
                  <NativeSelect {...register('smartHomeCategory')} {...aria('smartHomeCategory', errors.smartHomeCategory)} error={!!errors.smartHomeCategory}>
                    <option value="">{t('common.none')}</option>
                    {SMART_HOME_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {t(`smartHomeCategories.${c}`)}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field id="smartProtocol" label={t('products.form.fields.smartProtocol')}>
                  <NativeSelect {...register('smartProtocol')} {...aria('smartProtocol')}>
                    <option value="">{t('common.none')}</option>
                    {SMART_PROTOCOLS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <NumberField id="standbyWattage" label={t('products.form.fields.standbyWattage')} error={err(errors.standbyWattage)} register={register} />
              </div>
            )}
          </Section>
        </div>

        <div className="flex flex-col gap-6 xl:sticky xl:top-6">
          <Section title={t('products.form.sections.pricing')}>
            <div className="flex flex-col gap-4">
              <NumberField id="price" label={t('products.form.fields.price')} error={err(errors.price)} register={register} required decimal />
              <NumberField
                id="compareAtPrice"
                label={t('products.form.fields.compareAtPrice')}
                hint={t('products.form.fields.compareAtPriceHint')}
                error={err(errors.compareAtPrice)}
                register={register}
                decimal
              />
              {isNew ? (
                <NumberField id="stockQuantity" label={t('products.form.fields.stockQuantity')} error={err(errors.stockQuantity)} register={register} required />
              ) : (
                <div>
                  <div className="text-sm font-medium text-text-primary mb-1.5">{t('products.form.fields.currentStock')}</div>
                  <div className="flex items-center justify-between gap-3 rounded-md border border-surface-border px-3 h-10">
                    <span className="font-semibold tabular-nums text-text-primary">{formatNumber(product.stockQuantity)}</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setStockOpen(true)}>
                      {t('products.form.fields.adjustStock')}
                    </Button>
                  </div>
                </div>
              )}
              <NumberField
                id="lowStockThreshold"
                label={t('products.form.fields.lowStockThreshold')}
                error={err(errors.lowStockThreshold)}
                register={register}
                required
              />
            </div>
          </Section>

          <Section title={t('products.form.sections.visibility')}>
            <Checkbox id="isFeatured" label={t('products.form.fields.isFeatured')} {...register('isFeatured')} />
          </Section>

          <div className="flex gap-3">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => navigate('/admin/products')}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" className="flex-1" isLoading={save.isPending} disabled={!isNew && !isDirty}>
              {save.isPending ? t('common.saving') : t('common.save')}
            </Button>
          </div>
        </div>
      </div>

      {product && (
        <StockDialog
          product={
            stockOpen
              ? { id: product.id, name: product.name, stockQuantity: product.stockQuantity, lowStockThreshold: product.lowStockThreshold }
              : null
          }
          onClose={() => setStockOpen(false)}
        />
      )}
    </form>
  );
}

/** Thumbnail of an image field; loads only once typing has paused and the address looks complete. */
function ImagePreview({ url }: { url: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    const value = url.trim();
    const complete = /^https?:\/\/[^/\s]+\.[^/\s]+\/\S+$/i.test(value) || /^\/[^/\s]\S*$/.test(value);
    const timer = setTimeout(() => setSrc(complete ? value : null), 600);
    return () => clearTimeout(timer);
  }, [url]);
  return <ProductImage src={src} alt="" className="w-full h-full" />;
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Card>
      <CardContent className="p-6">
        <h2 className="text-lg font-bold text-text-primary">{title}</h2>
        {note ? <p className="text-sm text-text-muted mt-0.5 mb-4">{note}</p> : <div className="mb-4" />}
        {children}
      </CardContent>
    </Card>
  );
}

type NumberFieldName =
  | 'price'
  | 'compareAtPrice'
  | 'stockQuantity'
  | 'lowStockThreshold'
  | 'wattageOld'
  | 'wattageLed'
  | 'luminousFlux'
  | 'colorTemperature'
  | 'cri'
  | 'standbyWattage';

interface NumberFieldProps {
  id: NumberFieldName;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  decimal?: boolean;
  register: ReturnType<typeof useForm<ProductFormValues>>['register'];
}

/** Text input for a number: an empty field means "not set", which type="number" cannot tell apart from 0. */
function NumberField({ id, label, hint, error, required, decimal, register }: NumberFieldProps) {
  return (
    <Field id={id} label={label} hint={hint} error={error} required={required}>
      <Input
        {...register(id)}
        id={id}
        inputMode={decimal ? 'decimal' : 'numeric'}
        aria-invalid={!!error}
        aria-describedby={`${id}-help`}
        error={!!error}
        className="tabular-nums"
      />
    </Field>
  );
}
