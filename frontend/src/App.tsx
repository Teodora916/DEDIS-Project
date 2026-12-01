import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5000';

type Health = { status: string; database: boolean };

export default function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/api/health`)
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setError(true));
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center bg-surface-bg text-text-primary p-6">
      <div className="max-w-md w-full rounded-2xl border border-surface-border bg-surface-card p-8 space-y-4">
        <h1 className="text-3xl font-bold text-primary">LumiSave</h1>
        <p className="text-text-secondary">
          Energy-savings calculator and lighting e-shop. Starter project.
        </p>
        <p className="text-sm font-mono">
          API:{' '}
          {error ? 'unreachable' : health ? `${health.status}, database ${health.database ? 'connected' : 'down'}` : 'checking...'}
        </p>
      </div>
    </main>
  );
}
