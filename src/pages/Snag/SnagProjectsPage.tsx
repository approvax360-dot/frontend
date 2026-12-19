import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

type SnagProjectRow = {
  id: string;
  name: string;
  color?: string;
  snagEnabled?: boolean;
  _count?: { snagItems?: number; snagLocations?: number; snagMembers?: number };
  myRoles?: {
    isSnagger?: boolean;
    isDenager?: boolean;
    isCustomer?: boolean;
    isLevel2?: boolean;
  };
  isManager?: boolean;
};

type EligibleProject = {
  id: string;
  name: string;
  color?: string;
  snagConfig?: { id: string; enabled: boolean } | null;
};

const SnagProjectsPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || !!user?.isSuperAdmin;
  const [projects, setProjects] = useState<SnagProjectRow[]>([]);
  const [eligible, setEligible] = useState<EligibleProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [enablingId, setEnablingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/snag/projects');
      setProjects(Array.isArray(data) ? data : []);
      if (isAdmin) {
        const el = await api.get('/snag/eligible-projects');
        setEligible(Array.isArray(el.data) ? el.data : []);
      }
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Failed to load snag projects');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

  const enableProject = async (projectId: string) => {
    setEnablingId(projectId);
    try {
      await api.post(`/snag/projects/${projectId}/enable`);
      await load();
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Failed to enable snag');
    } finally {
      setEnablingId(null);
    }
  };

  const notEnabled = eligible.filter((p) => !p.snagConfig?.enabled);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-auto bg-surface">
      <div className="border-b border-border-subtle bg-surface-raised px-4 py-4 sm:px-6">
        <h1 className="text-lg font-semibold text-ink-primary">Snagger</h1>
        <p className="mt-0.5 text-sm text-ink-secondary">
          Enroll projects, add units, assign Snag / Denag people. Each snag follows clearance → denage → verify → customer.
        </p>
      </div>

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-4 sm:px-6">
        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-ink-caption">Loading…</p>
        ) : (
          <>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-caption">
              Your snag projects
            </h2>
            {projects.length === 0 ? (
              <p className="mb-6 rounded-xl border border-dashed border-border-subtle px-4 py-8 text-center text-sm text-ink-secondary">
                No snag projects yet.
                {isAdmin
                  ? ' Enable snag on a project below.'
                  : ' Ask an admin to enroll you on a snag project.'}
              </p>
            ) : (
              <ul className="mb-8 space-y-2">
                {projects.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => navigate(`/snag/projects/${p.id}`)}
                      className="flex w-full items-center gap-3 rounded-xl border border-border-subtle bg-surface-raised px-4 py-3 text-left transition hover:border-primary/40 hover:bg-surface"
                    >
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: p.color || '#6366f1' }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-ink-primary">{p.name}</span>
                        <span className="text-xs text-ink-caption">
                          {p._count?.snagItems ?? 0} snags · {p._count?.snagLocations ?? 0} locations ·{' '}
                          {p._count?.snagMembers ?? 0} people
                          {(p.myRoles || p.isManager) && (
                            <>
                              {' · '}
                              {[
                                p.isManager && 'Manager',
                                p.myRoles?.isSnagger && 'Snag',
                                p.myRoles?.isDenager && 'Denag',
                                p.myRoles?.isCustomer && 'Customer',
                              ]
                                .filter(Boolean)
                                .join(' / ')}
                            </>
                          )}
                        </span>
                      </span>
                      <svg className="h-4 w-4 text-ink-caption" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {isAdmin && (
              <>
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-caption">
                  Enable snag on a project
                </h2>
                {notEnabled.length === 0 ? (
                  <p className="text-sm text-ink-secondary">All org projects already have snag enabled (or none exist).</p>
                ) : (
                  <ul className="space-y-2">
                    {notEnabled.map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-raised px-4 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full"
                            style={{ backgroundColor: p.color || '#6366f1' }}
                          />
                          <span className="truncate font-medium text-ink-primary">{p.name}</span>
                        </div>
                        <button
                          type="button"
                          disabled={enablingId === p.id}
                          onClick={() => void enableProject(p.id)}
                          className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60"
                        >
                          {enablingId === p.id ? 'Enabling…' : 'Enable Snagger'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default SnagProjectsPage;
