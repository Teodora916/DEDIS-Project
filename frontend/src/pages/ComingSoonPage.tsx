import { Link } from 'react-router-dom';
import { Construction } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Placeholder for features scheduled in later implementation phases. */
export function ComingSoonPage() {
  return (
    <section className="max-w-xl mx-auto px-4 py-32 text-center space-y-6">
      <Construction className="w-12 h-12 mx-auto text-primary" />
      <h1 className="text-3xl font-bold text-text-primary">Coming soon</h1>
      <p className="text-text-secondary">
        This part of LumiSave (calculators, shop, cart, orders) is planned for the next
        implementation phases.
      </p>
      <Link to="/">
        <Button>Back to home</Button>
      </Link>
    </section>
  );
}
