import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';

interface UserRef {
  id: string;
  name: string;
  email?: string;
}

interface ParentMeeting {
  id: string;
  title: string;
  sequenceNumber: number;
  meetingDate?: string | null;
  summary?: string | null;
  conclusion?: string | null;
  status: string;
}

interface SiblingMeeting {
  id: string;
  title: string;
  sequenceNumber: number;
  meetingDate?: string | null;
  status: string;
  continuationType?: string | null;
}

interface OpenActionItem {
  id: string;
  title: string;
  displayNumber?: string;
  documentId: string;
  documentTitle?: string;
  documentSequence?: number;
  documentDate?: string | null;
  assignedTo?: UserRef | null;
  reportTo?: UserRef | null;
  dueDate?: string | null;
  priority?: string | null;
  taskId?: string | null;
  taskStatus?: string | null;
}

interface OverdueTask {
  id: string;
  title: string;
  status: string;
  dueDate?: string | null;
  assignee?: UserRef | null;
  project?: { id: string; name: string } | null;
  sourceDocumentId?: string | null;
}

interface ChangesRequested {
  id: string;
  comments?: string | null;
  actionAt?: string | null;
  approver: UserRef;
}

interface PreReadResponse {
  meetingId: string;
  parentMeeting: ParentMeeting | null;
  seriesId: string | null;
  siblings: SiblingMeeting[];
  openActionItems: OpenActionItem[];
  overdueTasks: OverdueTask[];
  parentChangesRequested: ChangesRequested[];
  summary: {
    openItemCount: number;
    overdueTaskCount: number;
    siblingCount: number;
  };
}

interface Props {
  documentId: string;
  /** Optional: hide if the meeting has neither parent nor series (no useful pre-read context). */
  autoHideWhenEmpty?: boolean;
  defaultCollapsed?: boolean;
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
  const due = new Date(d).getTime();
  const now = Date.now();
  return Math.max(0, Math.floor((now - due) / (24 * 3600 * 1000)));
};

const PriorityBadge = ({ value }: { value?: string | null }) => {
  if (!value) return null;
  const map: Record<string, string> = {
    high: 'bg-red-100 text-red-800',
    medium: 'bg-amber-100 text-amber-800',
    low: 'bg-slate-100 text-slate-700',
  };
  const cls = map[value.toLowerCase()] || 'bg-slate-100 text-slate-700';
  return <span className={`text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded ${cls}`}>{value}</span>;
};

export default function PreReadPanel({ documentId, autoHideWhenEmpty = true, defaultCollapsed = false }: Props) {
  const [data, setData] = useState<PreReadResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.get(`/documents/${documentId}/preread`);
        if (!cancelled) setData(res.data);
      } catch (err: any) {
        if (!cancelled) setError(err?.response?.data?.error || 'Failed to load pre-read context');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-4 mb-4">
        <div className="text-sm text-slate-500">Loading meeting pre-read…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 mb-4 text-sm text-rose-700">{error}</div>
    );
  }

  if (!data) return null;

  const hasAnything =
    data.parentMeeting ||
    data.siblings.length > 0 ||
    data.openActionItems.length > 0 ||
    data.overdueTasks.length > 0 ||
    data.parentChangesRequested.length > 0;

  if (autoHideWhenEmpty && !hasAnything) return null;

  return (
    <div className="bg-gradient-to-br from-indigo-50 via-white to-white border border-indigo-200 rounded-lg mb-4 overflow-hidden">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-indigo-50/60 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-indigo-600 text-white flex items-center justify-center text-sm font-semibold">
            PR
          </div>
          <div className="text-left">
            <div className="text-sm font-semibold text-slate-900">Meeting Pre-Read</div>
            <div className="text-xs text-slate-600">
              {data.summary.openItemCount} open item{data.summary.openItemCount === 1 ? '' : 's'} ·{' '}
              {data.summary.overdueTaskCount} overdue task{data.summary.overdueTaskCount === 1 ? '' : 's'} ·{' '}
              {data.summary.siblingCount} prior meeting{data.summary.siblingCount === 1 ? '' : 's'}
            </div>
          </div>
        </div>
        <span className="text-slate-500 text-sm">{collapsed ? 'Show' : 'Hide'}</span>
      </button>

      {!collapsed && (
        <div className="border-t border-indigo-100 p-4 space-y-5">
          {data.parentMeeting && (
            <section>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">
                Continued from
              </h4>
              <Link
                to={`/documents/${data.parentMeeting.id}`}
                className="block bg-white border border-slate-200 rounded-md p-3 hover:border-indigo-300 hover:shadow-sm transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 truncate">
                      #{data.parentMeeting.sequenceNumber} · {data.parentMeeting.title}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{fmtDate(data.parentMeeting.meetingDate)}</div>
                    {data.parentMeeting.conclusion && (
                      <div className="text-sm text-slate-700 mt-2 line-clamp-2">
                        <span className="font-medium text-slate-600">Conclusion: </span>
                        {data.parentMeeting.conclusion}
                      </div>
                    )}
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 capitalize whitespace-nowrap">
                    {data.parentMeeting.status.replace(/_/g, ' ')}
                  </span>
                </div>
              </Link>
            </section>
          )}

          {data.parentChangesRequested.length > 0 && (
            <section>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-amber-700 mb-2">
                Changes requested on previous MOM
              </h4>
              <ul className="space-y-2">
                {data.parentChangesRequested.map((c) => (
                  <li key={c.id} className="bg-amber-50 border border-amber-200 rounded p-2 text-sm">
                    <div className="font-medium text-amber-900">{c.approver.name}</div>
                    {c.comments && <div className="text-amber-800 mt-0.5">{c.comments}</div>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {data.openActionItems.length > 0 && (
            <section>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">
                Open items from previous meetings
              </h4>
              <div className="bg-white border border-slate-200 rounded-md divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {data.openActionItems.map((item) => (
                  <div key={item.id} className="p-2.5 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {item.displayNumber && (
                            <span className="text-[11px] text-slate-500 font-mono">{item.displayNumber}</span>
                          )}
                          <span className="font-medium text-slate-900 truncate">{item.title}</span>
                          <PriorityBadge value={item.priority} />
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                          <span>
                            {item.assignedTo ? (
                              <>Owner: <span className="text-slate-700">{item.assignedTo.name}</span></>
                            ) : (
                              <span className="text-rose-600">No owner</span>
                            )}
                          </span>
                          <span>·</span>
                          <span>Due {fmtDate(item.dueDate)}</span>
                          {item.documentTitle && (
                            <>
                              <span>·</span>
                              <Link
                                to={`/documents/${item.documentId}`}
                                className="text-indigo-600 hover:underline truncate"
                              >
                                from #{item.documentSequence} {item.documentTitle}
                              </Link>
                            </>
                          )}
                        </div>
                      </div>
                      {item.taskId ? (
                        <Link
                          to={`/tasks/${item.taskId}`}
                          className="text-xs px-2 py-1 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 whitespace-nowrap"
                        >
                          View task
                        </Link>
                      ) : (
                        <span className="text-xs px-2 py-1 rounded bg-slate-100 text-slate-600 whitespace-nowrap">
                          No task
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {data.overdueTasks.length > 0 && (
            <section>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-rose-700 mb-2">
                Overdue tasks for participants
              </h4>
              <div className="bg-white border border-rose-100 rounded-md divide-y divide-rose-50 max-h-56 overflow-y-auto">
                {data.overdueTasks.map((t) => (
                  <Link
                    key={t.id}
                    to={`/tasks/${t.id}`}
                    className="block p-2.5 text-sm hover:bg-rose-50/60"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">{t.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {t.assignee?.name || 'Unassigned'} · {t.project?.name || '—'}
                        </div>
                      </div>
                      <div className="text-right whitespace-nowrap">
                        <div className="text-xs font-medium text-rose-700">
                          {daysOverdue(t.dueDate)}d overdue
                        </div>
                        <div className="text-[11px] text-slate-500">{fmtDate(t.dueDate)}</div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {data.siblings.length > 0 && (
            <section>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">
                Recent meetings in this series
              </h4>
              <ul className="space-y-1.5">
                {data.siblings.map((s) => (
                  <li key={s.id}>
                    <Link
                      to={`/documents/${s.id}`}
                      className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded px-2.5 py-1.5 text-sm hover:border-indigo-300"
                    >
                      <span className="truncate">
                        <span className="text-slate-500 font-mono text-xs">#{s.sequenceNumber}</span>{' '}
                        <span className="text-slate-900">{s.title}</span>
                      </span>
                      <span className="text-xs text-slate-500 whitespace-nowrap">
                        {fmtDate(s.meetingDate)} · {s.status.replace(/_/g, ' ')}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {data.seriesId && (
                <Link
                  to={`/documents/series/${data.seriesId}`}
                  className="inline-block mt-2 text-xs text-indigo-700 hover:underline"
                >
                  View entire series →
                </Link>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
