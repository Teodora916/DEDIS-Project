import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ArrowLeft, BarChart3, CreditCard, FolderTree, LayoutDashboard, LogOut, Package, Receipt, Settings, Users, Zap, type LucideIcon } from 'lucide-react';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { authApi } from '@/api/auth';
import { useAuthStore } from '@/stores/authStore';
import { cn } from '@/lib/utils';

interface AdminLink {
  to: string;
  labelKey: 'dashboard' | 'orders' | 'payments' | 'reports' | 'products' | 'categories' | 'users' | 'settings';
  icon: LucideIcon;
  end?: boolean;
}

/** Sections of the admin panel; each is added when its page is ported. */
const LINKS: AdminLink[] = [
  { to: '/admin', labelKey: 'dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', labelKey: 'orders', icon: Receipt },
  { to: '/admin/payments', labelKey: 'payments', icon: CreditCard },
  { to: '/admin/reports', labelKey: 'reports', icon: BarChart3 },
  { to: '/admin/products', labelKey: 'products', icon: Package },
  { to: '/admin/categories', labelKey: 'categories', icon: FolderTree },
  { to: '/admin/users', labelKey: 'users', icon: Users },
  { to: '/admin/settings', labelKey: 'settings', icon: Settings },
];

export function AdminSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation('admin');
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // the local session ends either way
    }
    logout();
    toast.success(t('nav.loggedOut'));
    navigate('/');
  };

  return (
    <div className="h-full flex flex-col bg-surface-card border-r border-surface-border">
      <Link to="/admin" onClick={onNavigate} className="flex items-center gap-2 px-6 h-16 border-b border-surface-border shrink-0">
        <span className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
          <Zap className="w-5 h-5" />
        </span>
        <span className="font-display font-bold text-lg text-text-primary">LumiSave</span>
        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">{t('nav.badge')}</span>
      </Link>

      <nav className="flex-1 overflow-y-auto p-3 flex flex-col gap-1" aria-label={t('nav.label')}>
        {LINKS.map(({ to, labelKey, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                isActive ? 'bg-primary text-white' : 'text-text-secondary hover:bg-surface-subtle hover:text-text-primary',
              )
            }
          >
            <Icon className="w-5 h-5" />
            {t(`nav.${labelKey}`)}
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-surface-border flex flex-col gap-2">
        <div className="flex items-center gap-2 px-1">
          <ThemeToggle />
          <LanguageSwitcher />
        </div>
        <Link
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-text-secondary hover:bg-surface-subtle hover:text-text-primary"
        >
          <ArrowLeft className="w-4 h-4" /> {t('nav.backToShop')}
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-text-secondary hover:bg-red-500/10 hover:text-red-600 text-left"
        >
          <LogOut className="w-4 h-4" />
          <span className="flex-1 truncate">{t('nav.logout', { name: user?.firstName ?? '' })}</span>
        </button>
      </div>
    </div>
  );
}
