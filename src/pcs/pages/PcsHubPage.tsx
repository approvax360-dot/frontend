import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProjectStore } from '../../stores/projectStore';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';

type SnagProjectRow = {
  id: string;
  name: string;
  color?: string;
  _count?: { snagItems?: number; snagLocations?: number; snagMembers?: number };
  myRoles?: {
    isSnagger?: boolean;
    isDenager?: boolean;
    isCustomer?: boolean;
  };
};

type WorkspaceRow = {
  id: string;
  name: string;
  color?: string;
  pcsEnabled?: boolean;
  snagConfig?: { id: string; enabled: boolean } | null;
};

export default function PcsHubPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || !!user?.isSuperAdmin;
  const { projects } = useProjectStore();

  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [snagProjects, setSnagProjects] = useState<SnagProjectRow[]>([]);
  const [workspaces, setWorkspaces] = useState<WorkspaceRow[]>([]);

  const [workspacesLoading, setWorkspacesLoading] = useState(false);
  const workspacesLoadedRef = useRef(false);

  const loadWorkspaces = async () => {
    setWorkspacesLoading(true);
    try {
      const el = await api.get('/snag/eligible-projects');
      setWorkspaces(Array.isArray(el.data) ? el.data : []);
      workspacesLoadedRef.current = true;
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Failed to load workspaces');
    } finally {
      setWorkspacesLoading(false);
    }
  };

  const openAddModal = () => {
    setQuery('');
    setAddOpen(true);
    if (!workspacesLoadedRef.current) void loadWorkspaces();
  };

  const closeAddModal = () => {
    if (addingId) return;
    setAddOpen(false);
    setQuery('');
  };

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/snag/projects');
      setSnagProjects(Array.isArray(data) ? data : []);
      if (workspacesLoadedRef.current) workspacesLoadedRef.current = false;
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const snagIds = useMemo(() => new Set(snagProjects.map((p) => p.id)), [snagProjects]);

  const availableWorkspaces = useMemo(() => {
    const q = query.trim().toLowerCase();
    return workspaces
      .filter((w) => !w.snagConfig?.enabled && !snagIds.has(w.id))
      .filter((w) => !q || w.name.toLowerCase().includes(q));
  }, [workspaces, snagIds, query]);

  const addFromWorkspace = async (workspaceId: string) => {
    setAddingId(workspaceId);
    setError('');
    try {
      await api.post(`/snag/projects/${workspaceId}/enable`);
      navigate(`/pcs/projects/${workspaceId}/snag`);
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Failed to add project');
      setAddingId(null);
    }
  };

  const colorOf = (id: string, fallback?: string) =>
    fallback || (projects.find((p) => p.id === id)?.color as string) || '#6366f1';

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-section font-semibold text-ink-primary">Project Control</h1>
          <p className="mt-2 text-body text-ink-secondary">
            Add a workspace as a Snagger project. Other workspaces stay for tasks.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openAddModal}
            className="shrink-0 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white"
          >
            Add project
          </button>
        )}
      </div>

      {error && !addOpen && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <button
            type="button"
            aria-label="Close add project"
            className="absolute inset-0 bg-slate-900/45"
            onClick={closeAddModal}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-project-title"
            className="relative z-10 flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-border-subtle bg-surface-raised shadow-2xl sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-2 border-b border-border-subtle px-4 py-3">
              <div>
                <h2 id="add-project-title" className="text-sm font-semibold text-ink-primary">
                  Add project from workspace
                </h2>
                <p className="mt-0.5 text-xs text-ink-caption">
                  Search, then Add. It becomes a Snagger project right away.
                </p>
              </div>
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-sm text-ink-caption hover:bg-surface"
                onClick={closeAddModal}
              >
                Close
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3">
              {error && (
                <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                  {error}
                </div>
              )}
              <input
                autoFocus
                className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                placeholder="Search workspaces…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {loading || workspacesLoading ? (
                <p className="mt-3 text-sm text-ink-caption">Loading workspaces…</p>
              ) : availableWorkspaces.length === 0 ? (
                <p className="mt-3 text-sm text-ink-secondary">
                  {workspaces.length === 0
                    ? 'No workspaces found.'
                    : query
                      ? 'No matching workspaces left to add.'
                      : 'Every workspace is already a Snagger project.'}
                </p>
              ) : (
                <ul className="mt-3 max-h-72 space-y-1 overflow-y-auto">
                  {availableWorkspaces.map((ws) => (
                    <li
                      key={ws.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: ws.color || colorOf(ws.id) }}
                        />
                        <span className="truncate text-sm text-ink-primary">{ws.name}</span>
                      </div>
                      <button
                        type="button"
                        disabled={addingId === ws.id}
                        onClick={() => void addFromWorkspace(ws.id)}
                        className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60"
                      >
                        {addingId === ws.id ? 'Adding…' : 'Add'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      <section className="mt-8">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-caption">
          Snagger projects
        </h2>
        {loading ? (
          <p className="text-sm text-ink-caption">Loading…</p>
        ) : snagProjects.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border-subtle px-4 py-8 text-center text-sm text-ink-secondary">
            {isAdmin
              ? 'No Snagger projects yet. Use Add project to pick a workspace.'
              : 'No Snagger projects yet. Ask an admin to add you.'}
          </p>
        ) : (
          <ul className="space-y-2">
            {snagProjects.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/pcs/projects/${p.id}/snag`)}
                  className="flex w-full items-center gap-3 rounded-xl border border-border-subtle bg-surface-raised px-4 py-3 text-left transition hover:border-primary/40 hover:bg-surface"
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: p.color || colorOf(p.id) }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink-primary">{p.name}</span>
                    <span className="text-xs text-ink-caption">
                      {p._count?.snagItems ?? 0} snags · {p._count?.snagLocations ?? 0} locations ·{' '}
                      {p._count?.snagMembers ?? 0} people
                      {p.myRoles && (
                        <>
                          {' · '}
                          {[
                            p.myRoles.isSnagger && 'Snag',
                            p.myRoles.isDenager && 'Denag',
                            p.myRoles.isCustomer && 'Customer',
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
      </section>
    </div>
  );
}
