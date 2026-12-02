import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { accountApi, type MeDto } from '@/api/account';
import { useAuthStore } from '@/stores/authStore';

/** Protected page: calls GET /api/auth/me with the JWT to prove the token is accepted by the API. */
export function AccountPage() {
  const user = useAuthStore((s) => s.user);
  const [me, setMe] = useState<MeDto | null>(null);

  useEffect(() => {
    accountApi.me().then(setMe).catch(() => setMe(null));
  }, []);

  return (
    <section className="max-w-2xl mx-auto px-4 py-24">
      <div className="rounded-2xl border border-surface-border bg-surface-card p-8 space-y-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-8 h-8 text-primary" />
          <h1 className="text-2xl font-bold text-text-primary">
            {user ? `${user.firstName} ${user.lastName}` : 'My account'}
          </h1>
        </div>
        <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
          <dt className="text-text-muted">Email</dt>
          <dd className="text-text-primary">{me?.email ?? user?.email}</dd>
          <dt className="text-text-muted">Role</dt>
          <dd className="text-text-primary">{me?.role ?? user?.role}</dd>
          <dt className="text-text-muted">User ID</dt>
          <dd className="font-mono text-text-secondary break-all">{me?.userId ?? user?.id}</dd>
          <dt className="text-text-muted">Token check</dt>
          <dd className={me ? 'text-primary' : 'text-text-muted'}>
            {me ? 'Access token accepted by the API' : 'Checking...'}
          </dd>
        </dl>
      </div>
    </section>
  );
}
