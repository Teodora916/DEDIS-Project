import { Link } from 'react-router-dom';
import { Construction } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

/** Placeholder for features scheduled in later implementation phases. */
export function ComingSoonPage() {
  const { t } = useTranslation();
  return (
    <section className="max-w-xl mx-auto px-4 py-32 text-center space-y-6">
      <Construction className="w-12 h-12 mx-auto text-primary" />
      <h1 className="text-3xl font-bold text-text-primary">{t('comingSoon.title')}</h1>
      <p className="text-text-secondary">
        {t('comingSoon.text')}
      </p>
      <Link to="/">
        <Button>{t('comingSoon.back')}</Button>
      </Link>
    </section>
  );
}
