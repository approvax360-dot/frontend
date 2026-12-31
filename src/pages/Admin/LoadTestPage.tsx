import { useEffect, useState } from 'react';
import api from '../../services/api';

type PathRow = {
  path: string;
  kind: 'heavy' | 'simple';
  count: number;
  ok: number;
  failed: number;
  busy: number;
  slow: number;
  p50: number;
  p95: number;
  max: number;
};

type BurstResult = {
  users: number;
  distinctUsers?: number;
  mode: string;
  durationMs: number;
  peakInFlight: number;
  browserParallel?: number;
  requests: { total: number; ok: number; failed: number; busy: number; slow: number };
  heavy: { total: number; ok: number; slow: number; max: number };
  simple: { total: number; ok: number; slow: number; max: number };
  byPath: PathRow[];
  queryGuardAfter?: { killed?: number; busyRejects?: number; retries?: number; taskScansInUse?: number };
  memoryMb?: number;
};

type ReadyState = {
  running: boolean;
  usersReady: number;
  journey: string[];
  browserParallel: number;
};

export default function LoadTestPage() {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<BurstResult | null>(null);
  const [ready, setReady] = useState<ReadyState | null>(null);

  useEffect(() => {
    api
      .get<ReadyState>('/admin/load-burst')
      .then(({ data }) => setReady(data))
      .catch(() => setReady(null));
  }, []);

  const run = async () => {
    setRunning(true);
    setError('');
    try {
      const { data } = await api.post<BurstResult>(
        '/admin/load-burst',
        { users: 100 },
        { timeout: 180000 },
      );
      setResult(data);
      setReady((current) =>
        current ? { ...current, usersReady: data.distinctUsers ?? data.users, running: false } : current,
      );
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 404) setError('Load-test endpoint is not on this server yet. Restart the backend.');
      else setError(err?.response?.data?.error || err?.message || 'Load burst failed');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="h-full overflow-auto bg-slate-50 p-4 dark:bg-slate-900 sm:p-6">
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Load test</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            One click signs in 100 distinct users and opens the app the same way a browser does: parallel shell calls, then the tasks workspace. Metrics appear below.
          </p>
          {ready && (
            <p className="mt-2 text-xs text-slate-500">
              Sandbox users ready: {ready.usersReady}. Each user fires up to {ready.browserParallel} requests at once, like a browser.
            </p>
          )}
          <button
            type="button"
            onClick={() => void run()}
            disabled={running}
            className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {running ? 'Running 100 real users…' : 'Run 100-user burst'}
          </button>
          {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
        </div>

        {result && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat
                label="Users"
                value={String(result.distinctUsers ?? result.users)}
                hint="Distinct signed-in accounts"
              />
              <Stat label="Peak connections" value={String(result.peakInFlight)} hint="Requests in flight together" />
              <Stat label="Requests" value={`${result.requests.ok}/${result.requests.total}`} hint={`${result.requests.failed} failed · ${result.requests.busy} busy`} />
              <Stat label="Duration" value={`${Math.round(result.durationMs)} ms`} hint={`${result.requests.slow} slower than 1s`} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Stat label="Heavy requests" value={`${result.heavy.ok}/${result.heavy.total}`} hint={`slow ${result.heavy.slow} · max ${result.heavy.max} ms`} />
              <Stat label="Simple requests" value={`${result.simple.ok}/${result.simple.total}`} hint={`slow ${result.simple.slow} · max ${result.simple.max} ms`} />
            </div>
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-700">
                  <tr>
                    <th className="px-4 py-3">Path</th>
                    <th className="px-4 py-3">Kind</th>
                    <th className="px-4 py-3">Count</th>
                    <th className="px-4 py-3">OK</th>
                    <th className="px-4 py-3">Failed</th>
                    <th className="px-4 py-3">Busy</th>
                    <th className="px-4 py-3">Slow</th>
                    <th className="px-4 py-3">p50</th>
                    <th className="px-4 py-3">p95</th>
                    <th className="px-4 py-3">Max</th>
                  </tr>
                </thead>
                <tbody>
                  {result.byPath.map((row) => (
                    <tr key={row.path} className="border-b border-slate-100 last:border-b-0 dark:border-slate-700">
                      <td className="px-4 py-2 font-mono text-xs">{row.path}</td>
                      <td className="px-4 py-2 capitalize">{row.kind}</td>
                      <td className="px-4 py-2">{row.count}</td>
                      <td className="px-4 py-2">{row.ok}</td>
                      <td className="px-4 py-2">{row.failed}</td>
                      <td className="px-4 py-2">{row.busy}</td>
                      <td className="px-4 py-2">{row.slow}</td>
                      <td className="px-4 py-2">{row.p50} ms</td>
                      <td className="px-4 py-2">{row.p95} ms</td>
                      <td className="px-4 py-2">{row.max} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500">
              Query guard after: killed {result.queryGuardAfter?.killed ?? 0}, busy {result.queryGuardAfter?.busyRejects ?? 0}, retries {result.queryGuardAfter?.retries ?? 0}. Memory {result.memoryMb ?? '—'} MB.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}
