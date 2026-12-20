import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Search, ShieldCheck, UserRound, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/shared/Pagination';
import { NativeSelect } from '@/components/admin/fields';
import { AdminDialog } from '@/components/admin/AdminDialog';
import { adminApi, USER_ROLES, type AdminUserDto, type UserRole, type UserStatusFilter } from '@/api/admin';
import { getLocale } from '@/i18n/config';
import { cn, formatNumber, formatRSD } from '@/lib/utils';

const PAGE_SIZE = 20;
const STATUSES: UserStatusFilter[] = ['all', 'active', 'inactive'];

type PendingChange =
  | { user: AdminUserDto; kind: 'active'; isActive: boolean }
  | { user: AdminUserDto; kind: 'role'; role: UserRole };

/** User accounts (FR-15): activate/deactivate and role. Every change asks for confirmation. */
export function AdminUsersPage() {
  const { t } = useTranslation('admin');
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();

  const page = Math.max(1, Number(params.get('page')) || 1);
  const search = params.get('search') ?? '';
  const roleParam = params.get('role') ?? '';
  const role = (USER_ROLES as readonly string[]).includes(roleParam) ? (roleParam as UserRole) : undefined;
  const status = (STATUSES as string[]).includes(params.get('status') ?? '') ? (params.get('status') as UserStatusFilter) : 'all';
  const [searchText, setSearchText] = useState(search);
  const [pending, setPending] = useState<PendingChange | null>(null);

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

  useEffect(() => {
    if (searchText.trim() === search) return;
    const timer = setTimeout(() => setFilter('search', searchText.trim()), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setFilter is recreated on every render
  }, [searchText, search]);

  const query = { page, pageSize: PAGE_SIZE, search, role, status };
  const users = useQuery({
    queryKey: ['admin', 'users', query],
    queryFn: () => adminApi.users(query),
    placeholderData: keepPreviousData,
  });

  const apply = useMutation({
    mutationFn: (change: PendingChange) =>
      change.kind === 'active' ? adminApi.setUserActive(change.user.id, change.isActive) : adminApi.setUserRole(change.user.id, change.role),
    onSuccess: (saved, change) => {
      const name = fullName(saved);
      toast.success(
        change.kind === 'active'
          ? t(saved.isActive ? 'users.toast.activated' : 'users.toast.deactivated', { name })
          : t('users.toast.roleChanged', { name, role: t(`users.roles.${saved.role}`) }),
      );
      setPending(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
  });

  const data = users.data;
  const date = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium' });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-display font-bold text-text-primary">{t('users.title')}</h1>
        <p className="text-text-muted mt-1">{t('users.subtitle')}</p>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" aria-hidden="true" />
            <Input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t('users.search')}
              aria-label={t('users.search')}
              className="pl-9"
            />
          </div>
          <NativeSelect value={role ?? ''} onChange={(e) => setFilter('role', e.target.value)} aria-label={t('users.roleFilter')} className="lg:w-48">
            <option value="">{t('users.allRoles')}</option>
            {USER_ROLES.map((r) => (
              <option key={r} value={r}>
                {t(`users.roles.${r}`)}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            value={status}
            onChange={(e) => setFilter('status', e.target.value === 'all' ? '' : e.target.value)}
            aria-label={t('users.statusFilter')}
            className="lg:w-44"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`users.status.${s}`)}
              </option>
            ))}
          </NativeSelect>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="px-6 py-3 border-b border-surface-border text-sm text-text-muted flex flex-wrap justify-between gap-2" aria-live="polite">
            <span>{data ? t('users.count', { count: data.totalCount }) : t('common.loading')}</span>
            <span className="text-xs">{t('users.selfNote')}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-text-muted border-b border-surface-border">
                  <th scope="col" className="px-6 py-3 font-medium">{t('users.columns.user')}</th>
                  <th scope="col" className="px-3 py-3 font-medium">{t('users.columns.role')}</th>
                  <th scope="col" className="px-3 py-3 font-medium">{t('users.columns.status')}</th>
                  <th scope="col" className="px-3 py-3 font-medium text-right">{t('users.columns.orders')}</th>
                  <th scope="col" className="px-3 py-3 font-medium text-right hidden md:table-cell">{t('users.columns.spent')}</th>
                  <th scope="col" className="px-3 py-3 font-medium hidden lg:table-cell">{t('users.columns.joined')}</th>
                  <th scope="col" className="px-6 py-3">
                    <span className="sr-only">{t('common.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className={cn(users.isPlaceholderData && 'opacity-60')}>
                {!data &&
                  Array.from({ length: 6 }, (_, i) => (
                    <tr key={i} className="border-b border-surface-border">
                      <td colSpan={7} className="px-6 py-4">
                        <div className="h-8 bg-surface-subtle rounded-lg animate-pulse" />
                      </td>
                    </tr>
                  ))}
                {data?.items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-text-muted">
                      <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      {t('users.empty')}
                    </td>
                  </tr>
                )}
                {data?.items.map((u) => (
                  <tr key={u.id} className={cn('border-b border-surface-border last:border-0', !u.isActive && 'bg-surface-subtle/50')}>
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-2">
                        <span className={cn('font-medium', u.isActive ? 'text-text-primary' : 'text-text-muted')}>{fullName(u)}</span>
                        {u.isCurrentUser && (
                          <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-primary/10 text-primary">{t('users.you')}</span>
                        )}
                      </div>
                      <div className="text-xs text-text-muted break-all">{u.email}</div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-text-secondary">
                        {u.role === 'ADMIN' ? (
                          <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
                        ) : (
                          <UserRound className="w-4 h-4" aria-hidden="true" />
                        )}
                        {t(`users.roles.${u.role}`)}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={cn(
                          'inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
                          u.isActive ? 'bg-primary/10 text-primary' : 'bg-red-500/10 text-red-600',
                        )}
                      >
                        {u.isActive ? t('users.isActive') : t('users.isInactive')}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {u.paidOrders > 0 ? (
                        <Link
                          to={`/admin/orders?search=${encodeURIComponent(u.email)}`}
                          className="text-primary hover:underline"
                          aria-label={t('users.ordersLink', { name: fullName(u) })}
                        >
                          {formatNumber(u.paidOrders)}
                        </Link>
                      ) : (
                        <span className="text-text-muted">0</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap hidden md:table-cell">{formatRSD(u.totalSpent)}</td>
                    <td className="px-3 py-3 text-text-secondary whitespace-nowrap hidden lg:table-cell">{date.format(new Date(u.createdAt))}</td>
                    <td className="px-6 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="whitespace-nowrap"
                          disabled={u.isCurrentUser}
                          onClick={() => setPending({ user: u, kind: 'role', role: u.role === 'ADMIN' ? 'CUSTOMER' : 'ADMIN' })}
                        >
                          {u.role === 'ADMIN' ? t('users.actions.makeCustomer') : t('users.actions.makeAdmin')}
                        </Button>
                        <Button
                          variant={u.isActive ? 'ghost' : 'secondary'}
                          size="sm"
                          className={cn('w-24', u.isActive && 'text-red-600 hover:bg-red-500/10')}
                          disabled={u.isCurrentUser}
                          onClick={() => setPending({ user: u, kind: 'active', isActive: !u.isActive })}
                        >
                          {u.isActive ? t('users.actions.deactivate') : t('users.actions.activate')}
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

      <ConfirmChange change={pending} busy={apply.isPending} onCancel={() => setPending(null)} onConfirm={(c) => apply.mutate(c)} />
    </div>
  );
}

function ConfirmChange({
  change,
  busy,
  onCancel,
  onConfirm,
}: {
  change: PendingChange | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (change: PendingChange) => void;
}) {
  const { t } = useTranslation('admin');
  const name = change ? fullName(change.user) : '';
  const key = !change
    ? null
    : change.kind === 'active'
      ? change.isActive
        ? 'activate'
        : 'deactivate'
      : change.role === 'ADMIN'
        ? 'makeAdmin'
        : 'makeCustomer';
  const danger = key === 'deactivate' || key === 'makeCustomer';

  return (
    <AdminDialog
      open={change !== null}
      onOpenChange={(open) => !open && onCancel()}
      title={key ? t(`users.confirm.${key}Title`, { name }) : ''}
      description={key ? t(`users.confirm.${key}Text`, { name }) : undefined}
    >
      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} className="flex-1" isLoading={busy} onClick={() => change && onConfirm(change)}>
          {key && t(`users.actions.${key}`)}
        </Button>
      </div>
    </AdminDialog>
  );
}

function fullName(u: AdminUserDto) {
  return `${u.firstName} ${u.lastName}`.trim() || u.email;
}
