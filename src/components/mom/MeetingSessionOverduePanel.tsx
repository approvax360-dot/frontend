import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';

interface OverdueTask {
  id: string;
  title: string;
  status: string;
  dueDate?: string | null;
  assignee?: { id: string; name: string; email?: string } | null;
  project?: { id: string; name: string } | null;
}

interface Props {
  documentId: string;
}

const fmtDate = (d?: string | null) => {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return d;
  }
};

const daysOverdue = (d?: string | null): number => {
  if (!d) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / (24 * 3600 * 1000)));
};

/**
 * Read-only, collapsible list of overdue tasks for meeting attendees.
 * Excludes tasks already on this meeting's agenda (those are reviewed via
 * the Carried Forward section instead).
 */
export default function MeetingSessionOverduePanel({ documentId }: Props) {
  const [overdueTasks, setOverdueTasks] = useState<OverdueTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/documents/${documentId}/session-context`);
      setOverdueTasks(res.data.overdueTasks || []);
    } catch {
      setOverdueTasks([]);
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return null;
  if (overdueTasks.length === 0) return null;

  return (
    <section className="overflow-hidden rounded-xl border border-rose-200 bg-rose-50/40 dark:border-rose-900/50 dark:bg-rose-950/20">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition hover:bg-rose-50/80 dark:hover:bg-rose-950/40"
      >
        <div>
          <h3 className="text-sm font-semibold text-rose-900 dark:text-rose-200">
            Overdue work for attendees
          </h3>
          <p className="text-xs text-rose-700/80 dark:text-rose-300/80">
            {overdueTasks.length} overdue task{overdueTasks.length === 1 ? '' : 's'} outside this
            agenda — for awareness
          </p>
        </div>
        <span className="shrink-0 text-sm text-rose-700 dark:text-rose-300">
          {collapsed ? 'Show' : 'Hide'}
        </span>
      </button>
      {!collapsed && (
        <ul className="divide-y divide-rose-100 border-t border-rose-100 dark:divide-rose-900/30 dark:border-rose-900/40">
          {overdueTasks.map((t) => (
            <li key={t.id}>
              <Link
                to={`/tasks/${t.id}`}
                className="block px-4 py-2.5 transition hover:bg-white/70 dark:hover:bg-slate-900/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {t.title}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {t.assignee?.name || 'Unassigned'} · {t.project?.name || '—'}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-xs font-medium text-rose-700 dark:text-rose-400">
                      {daysOverdue(t.dueDate)}d overdue
                    </div>
                    <div className="text-[11px] text-slate-500">{fmtDate(t.dueDate)}</div>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
