import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ExternalLink, Home, Lightbulb, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { calculatorApi, type CalculatorSessionSummaryDto } from '@/api/calculator';
import { useCalculatorStore } from '@/stores/calculatorStore';
import { getLocale } from '@/i18n/config';
import { formatRSD } from '@/lib/utils';
import { SESSIONS_KEY, usePaybackLabel } from './calculatorHelpers';

/** FR-06: the user's saved LED and smart-home calculations, newest first. */
export function SavedCalculations() {
  const { t } = useTranslation('account');
  const payback = usePaybackLabel();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const loadLedSession = useCalculatorStore((s) => s.loadLedSession);
  const loadSmartHomeSession = useCalculatorStore((s) => s.loadSmartHomeSession);

  const sessions = useQuery({
    queryKey: SESSIONS_KEY,
    queryFn: async () => {
      const [led, smartHome] = await Promise.all([calculatorApi.getLedSessions(), calculatorApi.getSmartHomeSessions()]);
      return [...led, ...smartHome].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    },
  });

  const open = useMutation({
    mutationFn: async (s: CalculatorSessionSummaryDto) => {
      if (s.type === 'Led') {
        const saved = await calculatorApi.getLedSession(s.id);
        loadLedSession(saved.input, saved.result);
        return '/calculator/led';
      }
      const saved = await calculatorApi.getSmartHomeSession(s.id);
      loadSmartHomeSession(saved.input, saved.result);
      return '/calculator/smarthome';
    },
    onSuccess: (path) => navigate(path),
    onError: (err) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (s: CalculatorSessionSummaryDto) =>
      s.type === 'Led' ? calculatorApi.deleteLedSession(s.id) : calculatorApi.deleteSmartHomeSession(s.id),
    onSuccess: () => {
      toast.success(t('saved.deleted'));
      queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
    },
    onError: (err) => toast.error(err.message),
  });

  const dateFormat = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <div className="rounded-2xl border border-surface-border bg-surface-card p-8 space-y-5">
      <div>
        <h2 className="text-xl font-bold text-text-primary">{t('saved.title')}</h2>
        <p className="text-sm text-text-muted">{t('saved.description')}</p>
      </div>

      {sessions.isPending && <p className="text-sm text-text-muted">{t('saved.loading')}</p>}
      {sessions.isError && <p className="text-sm text-red-500">{t('saved.error')}</p>}

      {sessions.data?.length === 0 && (
        <div className="rounded-xl border border-dashed border-surface-border p-6 text-center space-y-3">
          <p className="text-sm text-text-muted">{t('saved.empty')}</p>
          <div className="flex flex-wrap justify-center gap-4 text-sm font-medium">
            <Link to="/calculator/led" className="text-primary hover:underline">{t('saved.toLed')}</Link>
            <Link to="/calculator/smarthome" className="text-primary hover:underline">{t('saved.toSmartHome')}</Link>
          </div>
        </div>
      )}

      {!!sessions.data?.length && (
        <ul className="divide-y divide-surface-border">
          {sessions.data.map((s) => {
            const Icon = s.type === 'Led' ? Lightbulb : Home;
            return (
              <li key={s.id} className="py-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-surface-subtle flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-medium text-text-primary">
                      {t(`saved.types.${s.type}`)}
                      {s.smartHomeScore !== null && (
                        <span className="ml-2 text-xs font-semibold text-primary">{t('saved.score', { score: s.smartHomeScore })}</span>
                      )}
                    </div>
                    <div className="text-xs text-text-muted">{dateFormat.format(new Date(s.createdAt))}</div>
                    <div className="text-sm text-text-secondary">
                      {t('saved.savingPerYear', { amount: formatRSD(s.totalAnnualSavingsRsd) })}
                      {' · '}
                      {t('saved.payback', { value: payback(s.paybackMonths) })}
                    </div>
                  </div>
                </div>
                <div className="flex gap-2 sm:shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => open.mutate(s)}
                    isLoading={open.isPending && open.variables?.id === s.id}
                    leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
                  >
                    {t('saved.open')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('saved.delete')}
                    title={t('saved.delete')}
                    onClick={() => window.confirm(t('saved.confirmDelete')) && remove.mutate(s)}
                    isLoading={remove.isPending && remove.variables?.id === s.id}
                  >
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
