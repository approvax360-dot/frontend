import { useCallback, useEffect, useState } from 'react';
import api from '../../services/api';

interface MobileAuditUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface MobileAuditLogItem {
  id: string;
  action: string;
  outcome: 'APPLIED' | 'DUPLICATE_SKIPPED' | 'CONFLICT_BLOCKED' | 'REJECTED' | string;
  userId: string | null;
  user: MobileAuditUser | null;
  ipAddress: string;
  userAgent: string;
  device: string;
  opId: string | null;
  opName: string;
  method: string;
  path: string;
  entityType: string;
  entityId: string | null;
  changedKeys: string[];
  statusCode: number | null;
  durationMs: number | null;
  clientTimestamp: string | null;
  reason: string | null;
  createdAt: string;
}

interface UserSummary {
  userId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  total: number;
  applied: number;
  duplicatesSkipped: number;
  conflictsBlocked: number;
  rejected: number;
  lastIp: string;
  lastSeenAt: string;
  lastAction: string;
}

interface MobileAuditResponse {
  totals: {
    total: number;
    applied: number;
    duplicatesSkipped: number;
    conflictsBlocked: number;
    rejected: number;
    uniqueUsers: number;
    uniqueIps: number;
  };
  userSummaries: UserSummary[];
  logs: MobileAuditLogItem[];
}

const outcomeBadge = (outcome: string) => {
  switch (outcome) {
    case 'APPLIED':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800';
    case 'DUPLICATE_SKIPPED':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800';
    case 'CONFLICT_BLOCKED':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800';
    default:
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800';
  }
};

const formatTime = (iso: string) => {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
};

const MobileAppLogsViewer = () => {
  const [data, setData] = useState<MobileAuditResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [outcomeFilter, setOutcomeFilter] = useState<string>('ALL');
  const [ipFilter, setIpFilter] = useState<string>('');
  const [search, setSearch] = useState<string>('');

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params: Record<string, string> = { limit: '250' };
      if (selectedUserId) params.userId = selectedUserId;
      if (outcomeFilter && outcomeFilter !== 'ALL') params.outcome = outcomeFilter;
      if (ipFilter.trim()) params.ip = ipFilter.trim();
      if (search.trim()) params.search = search.trim();

      const res = await api.get('/mobile-audit', { params });
      setData(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load mobile app logs');
    } finally {
      setLoading(false);
    }
  }, [selectedUserId, outcomeFilter, ipFilter, search]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const totals = data?.totals;
  const userSummaries = data?.userSummaries || [];
  const logs = data?.logs || [];

  return (
    <div className="space-y-6">
      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Mobile Ops</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {totals?.total ?? 0}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4">
          <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Applied</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-300">
            {totals?.applied ?? 0}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4">
          <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">Duplicates Blocked</p>
          <p className="mt-1 text-2xl font-bold text-indigo-700 dark:text-indigo-300">
            {totals?.duplicatesSkipped ?? 0}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4">
          <p className="text-xs font-medium text-amber-600 dark:text-amber-400">Conflicts Blocked</p>
          <p className="mt-1 text-2xl font-bold text-amber-700 dark:text-amber-300">
            {totals?.conflictsBlocked ?? 0}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4">
          <p className="text-xs font-medium text-rose-600 dark:text-rose-400">Rejected</p>
          <p className="mt-1 text-2xl font-bold text-rose-700 dark:text-rose-300">
            {totals?.rejected ?? 0}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Unique IPs</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {totals?.uniqueIps ?? 0}
          </p>
        </div>
      </div>

      {/* User-Wise Summary Strip */}
      <div className="rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              User-Wise Mobile Activity
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any user card to filter detailed mobile app sync logs below
            </p>
          </div>
          {selectedUserId && (
            <button
              type="button"
              onClick={() => setSelectedUserId('')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              Clear user filter
            </button>
          )}
        </div>

        {userSummaries.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
            No mobile app sync logs recorded yet. Perform any write in the mobile app to see logs here.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {userSummaries.map((u) => {
              const active = selectedUserId === u.userId;
              return (
                <button
                  key={u.userId}
                  type="button"
                  onClick={() => setSelectedUserId(active ? '' : u.userId)}
                  className={`text-left rounded-lg border p-3 transition-all ${
                    active
                      ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-900/20 ring-1 ring-indigo-500'
                      : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-600'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {u.userName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {u.userEmail}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 dark:bg-slate-700 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {u.total} ops
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                      ✓ {u.applied}
                    </span>
                    {u.duplicatesSkipped > 0 && (
                      <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                        ↺ {u.duplicatesSkipped} dup
                      </span>
                    )}
                    {u.conflictsBlocked > 0 && (
                      <span className="text-amber-600 dark:text-amber-400 font-medium">
                        ⚠ {u.conflictsBlocked} conflict
                      </span>
                    )}
                    {u.rejected > 0 && (
                      <span className="text-rose-600 dark:text-rose-400 font-medium">
                        ✕ {u.rejected} rejected
                      </span>
                    )}
                  </div>
                  <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>IP: {u.lastIp}</span>
                    <span>{formatTime(u.lastSeenAt)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search user, action, path, entity..."
          className="flex-1 min-w-[200px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
        />
        <input
          type="text"
          value={ipFilter}
          onChange={(e) => setIpFilter(e.target.value)}
          placeholder="Filter by IP..."
          className="w-40 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
        />
        <select
          value={outcomeFilter}
          onChange={(e) => setOutcomeFilter(e.target.value)}
          className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
        >
          <option value="ALL">All Outcomes</option>
          <option value="APPLIED">Applied</option>
          <option value="DUPLICATE_SKIPPED">Duplicate Skipped</option>
          <option value="CONFLICT_BLOCKED">Conflict Blocked</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <button
          type="button"
          onClick={fetchLogs}
          disabled={loading}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Detailed Audit Table */}
      <div className="overflow-x-auto rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700 text-sm">
          <thead className="bg-slate-50 dark:bg-slate-900/60">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Time</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">User</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">IP & Device</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Action & Route</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Changed Fields</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Outcome</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                  {loading ? 'Loading mobile audit logs…' : 'No matching mobile app logs found.'}
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-700/30">
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                    <div>{formatTime(log.createdAt)}</div>
                    {log.durationMs != null && (
                      <div className="text-[11px] text-slate-400">{log.durationMs} ms</div>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {log.user?.name || 'Unauthenticated'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {log.user?.email || '-'}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-xs">
                    <div className="font-mono text-slate-800 dark:text-slate-200">{log.ipAddress}</div>
                    <div className="text-[11px] text-slate-400 uppercase">{log.device}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {log.opName || log.action}
                    </div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {log.method} {log.path}
                    </div>
                    {log.reason && (
                      <div className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                        {log.reason}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {log.changedKeys.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {log.changedKeys.slice(0, 6).map((k) => (
                          <span
                            key={k}
                            className="rounded bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 text-[11px]"
                          >
                            {k}
                          </span>
                        ))}
                        {log.changedKeys.length > 6 && (
                          <span className="text-[11px] text-slate-400">
                            +{log.changedKeys.length - 6}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${outcomeBadge(
                        log.outcome
                      )}`}
                    >
                      {log.outcome.replace(/_/g, ' ')}
                    </span>
                    {log.statusCode != null && (
                      <div className="mt-0.5 text-[11px] text-slate-400">HTTP {log.statusCode}</div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default MobileAppLogsViewer;
