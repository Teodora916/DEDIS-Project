import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';

/** One headline number; a pulse placeholder while value is undefined. */
export function StatTile({ label, value, note }: { label: string; value?: string; note?: ReactNode }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-sm text-text-muted">{label}</p>
        {value === undefined ? (
          <div className="h-8 w-2/3 bg-surface-subtle rounded animate-pulse mt-2" />
        ) : (
          <p className="text-2xl font-semibold text-text-primary mt-1">{value}</p>
        )}
        {note && <p className="text-xs text-text-muted mt-1">{note}</p>}
      </CardContent>
    </Card>
  );
}
