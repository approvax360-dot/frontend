import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';

interface UserRef {
  id: string;
  name: string;
  email?: string;
}

interface SeriesMeeting {
  id: string;
  title: string;
  sequenceNumber: number;
  meetingDate?: string | null;
  status: string;
  meetingType?: string | null;
  meetingPriority?: string | null;
  recurrenceType?: string | null;
  continuationType?: string | null;
  parentMeetingId?: string | null;
  project?: { id: string; name: string; color?: string } | null;
  department?: { id: string; name: string } | null;
  documentType?: { id: string; name: string; displayName: string } | null;
  chair?: UserRef | null;
  createdBy?: UserRef | null;
  _count?: { participants: number; agendaItems: number };
  actionRollup?: {
    total: number;
    completed: number;
    openOrInProgress: number;
  };
}

interface SeriesResponse {
  seriesId: string;
  total: number;
  meetings: SeriesMeeting[];
}

const fmtDate = (d?: string | null) => {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return d;
  }
};

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700',
  submitted: 'bg-blue-100 text-blue-800',
  changes_requested: 'bg-amber-100 text-amber-800',
  approved: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-rose-100 text-rose-800',
  in_execution: 'bg-indigo-100 text-indigo-800',
  closed: 'bg-slate-200 text-slate-800',
};

const StatusPill = ({ status }: { status: string }) => {
  const cls = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700';
  return (
    <span className={`inline-flex items-center text-[11px] uppercase tracking-wide font-medium px-2 py-0.5 rounded ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
};

const RollupBar = ({ rollup }: { rollup?: SeriesMeeting['actionRollup'] }) => {
  if (!rollup || rollup.total === 0) {
    return <div className="text-xs text-slate-400">No action items</div>;
  }
  const pct = Math.round((rollup.completed / rollup.total) * 100);
  return (
    <div className="w-full">
      <div className="flex items-center justify-between text-[11px] text-slate-600 mb-0.5">
        <span>
          {rollup.completed}/{rollup.total} done
        </span>
        <span>{pct}%</span>
      </div>
      <div className="h-1.5 bg-slate-100 rounded overflow-hidden">
        <div
          className={`h-full ${pct === 100 ? 'bg-emerald-500' : 'bg-indigo-500'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

const MeetingSeriesPage = () => {
  const { seriesId } = useParams<{ seriesId: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<SeriesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('');

  useEffect(() => {
    if (!seriesId) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.get(`/documents/series/${seriesId}/meetings`);
        if (!cancelled) setData(res.data);
      } catch (err: any) {
        if (!cancelled) setError(err?.response?.data?.error || 'Failed to load series');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [seriesId]);

  const filtered = useMemo(() => {
    if (!data) return [];
    if (!statusFilter) return data.meetings;
    return data.meetings.filter((m) => m.status === statusFilter);
  }, [data, statusFilter]);

  const stats = useMemo(() => {
    if (!data) return null;
    const total = data.meetings.length;
    const closed = data.meetings.filter((m) => m.status === 'approved' || m.status === 'closed').length;
    const open = total - closed;
    let totalActions = 0;
    let completedActions = 0;
    data.meetings.forEach((m) => {
      if (m.actionRollup) {
        totalActions += m.actionRollup.total;
        completedActions += m.actionRollup.completed;
      }
    });
    return { total, closed, open, totalActions, completedActions };
  }, [data]);

  const seriesTitle = useMemo(() => {
    if (!data || data.meetings.length === 0) return 'Meeting Series';
    // Use the most recent meeting's title (strip leading "Meeting #N -" if present)
    const newest = data.meetings[0];
    return newest.title || 'Meeting Series';
  }, [data]);

  if (loading) {
    return (
      <div className="p-6">
        <div className="text-sm text-slate-500">Loading series…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-rose-50 border border-rose-200 rounded p-4 text-rose-700">{error}</div>
      </div>
    );
  }

  if (!data || data.total === 0) {
    return (
      <div className="p-6">
        <button onClick={() => navigate(-1)} className="text-sm text-slate-600 hover:text-slate-900 mb-4">
          ← Back
        </button>
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center">
          <h2 className="text-lg font-semibold text-slate-800">No meetings found in this series</h2>
          <p className="text-sm text-slate-500 mt-1">
            The series may have been deleted or you may not have access to its meetings.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
        <button onClick={() => navigate(-1)} className="hover:text-slate-900">
          ← Back
        </button>
        <span>·</span>
        <span>Series</span>
        <span>·</span>
        <span className="font-mono truncate">{seriesId}</span>
      </div>

      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{seriesTitle}</h1>
          <p className="text-sm text-slate-600 mt-1">
            All meetings linked to this series, in chronological order.
          </p>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500 uppercase tracking-wide">Meetings</div>
            <div className="text-2xl font-semibold text-slate-900 mt-1">{stats.total}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500 uppercase tracking-wide">Open</div>
            <div className="text-2xl font-semibold text-indigo-700 mt-1">{stats.open}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500 uppercase tracking-wide">Closed</div>
            <div className="text-2xl font-semibold text-emerald-700 mt-1">{stats.closed}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500 uppercase tracking-wide">Action Items</div>
            <div className="text-2xl font-semibold text-slate-900 mt-1">
              {stats.completedActions}
              <span className="text-slate-400 text-base font-normal">/{stats.totalActions} done</span>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 mb-3">
        <label className="text-xs text-slate-600">Filter:</label>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-sm border border-slate-300 rounded px-2 py-1 bg-white"
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="submitted">Submitted</option>
          <option value="changes_requested">Changes Requested</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="closed">Closed</option>
        </select>
        <div className="ml-auto text-xs text-slate-500">{filtered.length} shown</div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wide">
            <tr>
              <th className="text-left px-4 py-2 font-medium">#</th>
              <th className="text-left px-4 py-2 font-medium">Meeting</th>
              <th className="text-left px-4 py-2 font-medium">Date</th>
              <th className="text-left px-4 py-2 font-medium">Status</th>
              <th className="text-left px-4 py-2 font-medium">Chair</th>
              <th className="text-left px-4 py-2 font-medium w-48">Action items</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((m) => (
              <tr key={m.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 text-slate-500 font-mono text-xs whitespace-nowrap">
                  #{m.sequenceNumber}
                </td>
                <td className="px-4 py-3 min-w-[260px]">
                  <Link to={`/documents/${m.id}`} className="font-medium text-slate-900 hover:text-indigo-700">
                    {m.title}
                  </Link>
                  <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                    {m.project?.name && <span>{m.project.name}</span>}
                    {m.department?.name && (
                      <>
                        <span>·</span>
                        <span>{m.department.name}</span>
                      </>
                    )}
                    {m.continuationType && (
                      <>
                        <span>·</span>
                        <span className="capitalize">{m.continuationType.replace(/_/g, ' ')}</span>
                      </>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{fmtDate(m.meetingDate)}</td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <StatusPill status={m.status} />
                </td>
                <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                  {m.chair?.name || m.createdBy?.name || '—'}
                </td>
                <td className="px-4 py-3">
                  <RollupBar rollup={m.actionRollup} />
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                  No meetings match the current filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default MeetingSeriesPage;
