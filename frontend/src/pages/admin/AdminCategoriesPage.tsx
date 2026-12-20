import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { AdminDialog } from '@/components/admin/AdminDialog';
import { Field, Textarea } from '@/components/admin/fields';
import { invalidateCatalogue } from '@/components/admin/catalogueQueries';
import { adminApi, type AdminCategoryDto } from '@/api/admin';
import { v, type AdminValidationKey } from './productValidation';

// Mirrors SaveCategoryValidator on the server
const categorySchema = z.object({
  name: z.string().trim().min(1, v('required')).max(200, v('tooLong')),
  description: z.string().trim().max(1000, v('tooLong')),
  imageUrl: z
    .string()
    .trim()
    .max(500, v('tooLong'))
    .refine((s) => s === '' || (s.startsWith('/') && !s.startsWith('//')) || /^https?:\/\/\S+$/i.test(s), v('url')),
  sortOrder: z
    .string()
    .trim()
    .refine((s) => /^\d+$/.test(s), v('integer'))
    .refine((s) => Number(s) <= 1000, v('outOfRange')),
});
type CategoryFormValues = z.infer<typeof categorySchema>;

/** Categories of the shop (FR-13). Only an empty category can be deleted. */
export function AdminCategoriesPage() {
  const { t } = useTranslation('admin');
  const queryClient = useQueryClient();
  const categories = useQuery({ queryKey: ['admin', 'categories'], queryFn: adminApi.categories });

  /** null = closed, 'new' = create, a category = edit */
  const [editing, setEditing] = useState<AdminCategoryDto | 'new' | null>(null);
  const [deleting, setDeleting] = useState<AdminCategoryDto | null>(null);

  const remove = useMutation({
    mutationFn: (c: AdminCategoryDto) => adminApi.deleteCategory(c.id),
    onSuccess: (_, c) => {
      toast.success(t('categories.deleted', { name: c.name }));
      setDeleting(null);
      void invalidateCatalogue(queryClient);
    },
  });

  const nextSortOrder = Math.max(0, ...(categories.data ?? []).map((c) => c.sortOrder)) + 1;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-text-primary">{t('categories.title')}</h1>
          <p className="text-text-muted mt-1">{t('categories.subtitle')}</p>
        </div>
        <Button leftIcon={<Plus className="w-4 h-4" />} onClick={() => setEditing('new')}>
          {t('categories.new')}
        </Button>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-text-muted border-b border-surface-border">
                <th scope="col" className="px-6 py-3 font-medium">{t('categories.columns.name')}</th>
                <th scope="col" className="px-3 py-3 font-medium">{t('categories.columns.products')}</th>
                <th scope="col" className="px-3 py-3 font-medium text-right">{t('categories.columns.sortOrder')}</th>
                <th scope="col" className="px-6 py-3">
                  <span className="sr-only">{t('common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {!categories.data &&
                Array.from({ length: 4 }, (_, i) => (
                  <tr key={i} className="border-b border-surface-border">
                    <td colSpan={4} className="px-6 py-4">
                      <div className="h-8 bg-surface-subtle rounded-lg animate-pulse" />
                    </td>
                  </tr>
                ))}
              {categories.data?.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-text-muted">
                    <FolderTree className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    {t('categories.empty')}
                  </td>
                </tr>
              )}
              {categories.data?.map((c) => (
                <tr key={c.id} className="border-b border-surface-border last:border-0">
                  <td className="px-6 py-3">
                    <div className="font-medium text-text-primary">{c.name}</div>
                    <div className="text-xs text-text-muted font-mono">{c.slug}</div>
                  </td>
                  <td className="px-3 py-3 text-text-secondary whitespace-nowrap">
                    {t('categories.productCount', { active: c.activeProductCount, total: c.productCount })}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-text-secondary">{c.sortOrder}</td>
                  <td className="px-6 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(c)} aria-label={`${t('common.edit')} ${c.name}`}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-500/10"
                        disabled={c.productCount > 0}
                        title={c.productCount > 0 ? t('categories.cannotDelete') : undefined}
                        onClick={() => setDeleting(c)}
                        aria-label={`${t('common.delete')} ${c.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      {categories.data?.some((c) => c.productCount > 0) && (
        <p className="text-xs text-text-muted -mt-3">{t('categories.cannotDelete')}</p>
      )}

      <AdminDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        title={editing === 'new' ? t('categories.form.newTitle') : t('categories.form.editTitle')}
      >
        {editing !== null && (
          <CategoryForm
            key={editing === 'new' ? 'new' : editing.id}
            category={editing === 'new' ? null : editing}
            nextSortOrder={nextSortOrder}
            onDone={() => setEditing(null)}
          />
        )}
      </AdminDialog>

      <AdminDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t('categories.deleteTitle')}
        description={deleting && t('categories.deleteText', { name: deleting.name })}
      >
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setDeleting(null)}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" className="flex-1" isLoading={remove.isPending} onClick={() => deleting && remove.mutate(deleting)}>
            {t('common.delete')}
          </Button>
        </div>
      </AdminDialog>
    </div>
  );
}

function CategoryForm({
  category,
  nextSortOrder,
  onDone,
}: {
  category: AdminCategoryDto | null;
  nextSortOrder: number;
  onDone: () => void;
}) {
  const { t } = useTranslation('admin');
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: category?.name ?? '',
      description: category?.description ?? '',
      imageUrl: category?.imageUrl ?? '',
      sortOrder: String(category?.sortOrder ?? nextSortOrder),
    },
  });

  const save = useMutation({
    mutationFn: (f: CategoryFormValues) => {
      const dto = {
        name: f.name.trim(),
        description: f.description.trim() || null,
        imageUrl: f.imageUrl.trim() || null,
        sortOrder: Number(f.sortOrder),
      };
      return category ? adminApi.updateCategory(category.id, dto) : adminApi.createCategory(dto);
    },
    onSuccess: (saved) => {
      toast.success(t(category ? 'categories.saved' : 'categories.created', { name: saved.name }));
      void invalidateCatalogue(queryClient);
      onDone();
    },
  });

  const err = (message?: string) => (message ? t(message as AdminValidationKey) : undefined);
  const aria = (id: string, invalid: boolean) => ({ id, 'aria-invalid': invalid, 'aria-describedby': `${id}-help` });

  return (
    <form onSubmit={handleSubmit((f) => save.mutate(f))} className="flex flex-col gap-4" noValidate>
      <Field id="category-name" label={t('categories.form.name')} error={err(errors.name?.message)} required>
        <Input {...register('name')} {...aria('category-name', !!errors.name)} error={!!errors.name} autoFocus />
      </Field>
      <Field id="category-description" label={t('categories.form.description')} error={err(errors.description?.message)}>
        <Textarea rows={3} {...register('description')} {...aria('category-description', !!errors.description)} error={!!errors.description} />
      </Field>
      <Field id="category-image" label={t('categories.form.imageUrl')} error={err(errors.imageUrl?.message)}>
        <Input {...register('imageUrl')} {...aria('category-image', !!errors.imageUrl)} error={!!errors.imageUrl} placeholder="https://" />
      </Field>
      <Field
        id="category-sort"
        label={t('categories.form.sortOrder')}
        hint={t('categories.form.sortOrderHint')}
        error={err(errors.sortOrder?.message)}
      >
        <Input {...register('sortOrder')} {...aria('category-sort', !!errors.sortOrder)} error={!!errors.sortOrder} inputMode="numeric" className="w-28" />
      </Field>
      <div className="flex gap-3 mt-2">
        <Button type="button" variant="secondary" className="flex-1" onClick={onDone}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" className="flex-1" isLoading={save.isPending}>
          {t('common.save')}
        </Button>
      </div>
    </form>
  );
}
