import { useState } from 'react';
import { Outlet, ScrollRestoration } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Menu, X } from 'lucide-react';
import { AdminSidebar } from './AdminSidebar';

/** Layout of the admin panel: fixed sidebar on desktop, slide-in sidebar on small screens. Behind ProtectedRoute adminOnly. */
export function AdminShell() {
  const { t } = useTranslation('admin');
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-surface-bg text-text-primary">
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 z-30">
        <AdminSidebar />
      </aside>

      {/* Small screens: top bar + drawer */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center gap-3 h-14 px-4 bg-surface-card border-b border-surface-border">
        <button type="button" onClick={() => setOpen(true)} aria-label={t('nav.open')} className="p-2 -ml-2">
          <Menu className="w-6 h-6" />
        </button>
        <span className="font-display font-bold">{t('nav.title')}</span>
      </header>
      {open && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%]">
            <AdminSidebar onNavigate={() => setOpen(false)} />
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('nav.close')}
              className="absolute top-4 -right-12 w-9 h-9 rounded-full bg-surface-card flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </aside>
        </div>
      )}

      <main className="lg:pl-64">
        <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
          <Outlet />
        </div>
      </main>
      <ScrollRestoration />
    </div>
  );
}
