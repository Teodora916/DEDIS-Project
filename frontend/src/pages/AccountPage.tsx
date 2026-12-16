import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { accountApi, type MeDto } from '@/api/account';
import { useAuthStore } from '@/stores/authStore';
import { SavedCalculations } from '@/components/calculator/SavedCalculations';

/** Protected page: profile (GET /api/auth/me proves the JWT is accepted) and saved calculations (FR-06). */
export function AccountPage() {
  const { t } = useTranslation('account');
  const user = useAuthStore((s) => s.user);
  const [me, setMe] = useState<MeDto | null>(null);

  useEffect(() => {
    accountApi.me().then(setMe).catch(() => setMe(null));
  }, []);

  return (
    <section className="max-w-3xl mx-auto px-4 py-24 space-y-8">
      <div className="rounded-2xl border border-surface-border bg-surface-card p-8 space-y-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-8 h-8 text-primary" />
          <h1 className="text-2xl font-bold text-text-primary">
            {user ? `${user.firstName} ${user.lastName}` : t('title')}
          </h1>
        </div>
        <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
          <dt className="text-text-muted">{t('email')}</dt>
          <dd className="text-text-primary">{me?.email ?? user?.email}</dd>
          <dt className="text-text-muted">{t('role')}</dt>
          <dd className="text-text-primary">{me?.role ?? user?.role}</dd>
          <dt className="text-text-muted">{t('userId')}</dt>
          <dd className="font-mono text-text-secondary break-all">{me?.userId ?? user?.id}</dd>
          <dt className="text-text-muted">{t('tokenCheck')}</dt>
          <dd className={me ? 'text-primary' : 'text-text-muted'}>
            {me ? t('tokenAccepted') : t('checking')}
          </dd>
        </dl>
      </div>

      <SavedCalculations />
    </section>
  );
}
