import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import api from '../../services/api';

export interface GmailStatus {
  configured: boolean;
  permitted: boolean;
  canManage: boolean;
  connected: boolean;
  status: 'active' | 'needs_reauth' | null;
  email: string | null;
  connectedAt: string | null;
  scopes: string[];
  requestedScopes: string[];
  logs: { to: string; subject: string; trigger: string; ok: boolean; error?: string; sentAt: string }[];
}

interface PermissionUser {
  id: string;
  name: string;
  email: string;
  role: string;
  permitted: boolean;
  connectedEmail: string | null;
}

const TRIGGER_LABELS: Record<string, string> = {
  interview_scheduled: 'Interview scheduled',
  interview_rescheduled: 'Interview rescheduled',
  offer_letter: 'Offer letter',
  manual: 'Test mail',
};

const errorText = (error: any, fallback: string) => error?.response?.data?.error || error?.message || fallback;

const GmailInboxPanel = ({ status, onRefresh }: { status: GmailStatus; onRefresh: () => Promise<void> }) => {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [testTo, setTestTo] = useState('');
  const [testSubject, setTestSubject] = useState('Test mail from ApprovaX');
  const [testBody, setTestBody] = useState('Your Gmail is connected to ApprovaX.');

  const [users, setUsers] = useState<PermissionUser[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [userSearch, setUserSearch] = useState('');
  const [savingPermissions, setSavingPermissions] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get('gmail');
    if (result === 'connected') setMessage({ tone: 'ok', text: 'Gmail connected.' });
    if (result === 'error') setMessage({ tone: 'error', text: `Gmail connection failed: ${params.get('reason') || 'unknown error'}` });
    if (result) window.history.replaceState({}, '', `${window.location.pathname}?tab=gmail`);
  }, []);

  useEffect(() => {
    if (!status.canManage) return;
    api
      .get('/gmail/permissions')
      .then((response: any) => {
        const list: PermissionUser[] = response.data?.users || [];
        setUsers(list);
        setSelected(new Set(list.filter((u) => u.permitted).map((u) => u.id)));
      })
      .catch((error: any) => setMessage({ tone: 'error', text: errorText(error, 'Failed to load users') }));
  }, [status.canManage]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(q));
  }, [users, userSearch]);

  const connect = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const response: any = await api.get('/gmail/connect-url');
      window.location.href = response.data.url;
    } catch (error: any) {
      setMessage({ tone: 'error', text: errorText(error, 'Failed to start Gmail connection') });
      setBusy(false);
    }
  };

  const disconnect = async () => {
    if (!confirm('Disconnect your Gmail? Candidate mails will go from the HR mailbox again.')) return;
    setBusy(true);
    try {
      await api.delete('/gmail');
      await onRefresh();
      setMessage({ tone: 'ok', text: 'Gmail disconnected.' });
    } catch (error: any) {
      setMessage({ tone: 'error', text: errorText(error, 'Failed to disconnect') });
    } finally {
      setBusy(false);
    }
  };

  const sendTest = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const response: any = await api.post('/gmail/send-test', { to: testTo, subject: testSubject, body: testBody });
      setMessage({ tone: 'ok', text: `Test mail sent from ${response.data.from}.` });
      await onRefresh();
    } catch (error: any) {
      setMessage({ tone: 'error', text: errorText(error, 'Failed to send test mail') });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const savePermissions = async () => {
    setSavingPermissions(true);
    try {
      await api.put('/gmail/permissions', { userIds: [...selected] });
      setUsers((prev) => prev.map((u) => ({ ...u, permitted: selected.has(u.id), connectedEmail: selected.has(u.id) ? u.connectedEmail : null })));
      setMessage({ tone: 'ok', text: 'Gmail access updated.' });
      await onRefresh();
    } catch (error: any) {
      setMessage({ tone: 'error', text: errorText(error, 'Failed to save Gmail access') });
    } finally {
      setSavingPermissions(false);
    }
  };

  const toggleUser = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const card = 'rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800';
  const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100';

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            message.tone === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300'
          }`}
        >
          {message.text}
        </div>
      )}

      {!status.configured && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
          Google OAuth needs to be configured on the server before Gmail can connect.
        </div>
      )}

      {status.permitted && (
        <div className={card}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Your Gmail</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Recruitment mails to candidates (interview scheduled, rescheduled, and offer letters) go from your own Gmail
                when it is connected.
              </p>
              {status.connected ? (
                <p className="mt-3 text-sm">
                  <span
                    className={`mr-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      status.status === 'active'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                    }`}
                  >
                    {status.status === 'active' ? 'Connected' : 'Reconnect needed'}
                  </span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">{status.email}</span>
                  {status.connectedAt && (
                    <span className="ml-2 text-slate-500">since {format(new Date(status.connectedAt), 'dd MMM yyyy')}</span>
                  )}
                </p>
              ) : (
                <p className="mt-3 text-sm text-slate-500">Not connected. Candidate mails go from the HR mailbox.</p>
              )}
            </div>
            <div className="flex gap-2">
              {(!status.connected || status.status !== 'active') && (
                <button
                  onClick={connect}
                  disabled={busy || !status.configured}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {status.connected ? 'Reconnect Gmail' : 'Connect Gmail'}
                </button>
              )}
              {status.connected && (
                <button
                  onClick={disconnect}
                  disabled={busy}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Disconnect
                </button>
              )}
            </div>
          </div>

          {status.connected && status.status === 'active' && (
            <div className="mt-6 grid gap-3 border-t border-slate-200 pt-5 dark:border-slate-700 md:grid-cols-2">
              <div className="md:col-span-2 text-sm font-semibold text-slate-800 dark:text-slate-200">Send a test mail</div>
              <input className={input} placeholder="Recipient email" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
              <input className={input} placeholder="Subject" value={testSubject} onChange={(e) => setTestSubject(e.target.value)} />
              <textarea className={`${input} md:col-span-2`} rows={3} value={testBody} onChange={(e) => setTestBody(e.target.value)} />
              <div className="md:col-span-2">
                <button
                  onClick={sendTest}
                  disabled={busy || !testTo.trim()}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
                >
                  Send test
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {status.permitted && (
        <div className={card}>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Recent sends</h2>
          {status.logs.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No mails sent through your Gmail yet.</p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-700">
              {status.logs.map((log, index) => (
                <div key={`${log.sentAt}-${index}`} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900 dark:text-slate-100">{log.subject}</div>
                    <div className="text-xs text-slate-500">
                      {TRIGGER_LABELS[log.trigger] || log.trigger} · to {log.to}
                      {log.error ? ` · ${log.error}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        log.ok
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
                          : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                      }`}
                    >
                      {log.ok ? 'Sent' : 'Failed'}
                    </span>
                    <span className="text-xs text-slate-500">{format(new Date(log.sentAt), 'dd MMM, HH:mm')}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {status.canManage && (
        <div className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Gmail access</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Only the people you select see the Gmail tab and can connect their own Gmail.
              </p>
            </div>
            <button
              onClick={savePermissions}
              disabled={savingPermissions}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {savingPermissions ? 'Saving...' : `Save access (${selected.size})`}
            </button>
          </div>
          <input
            className={`${input} mt-4`}
            placeholder="Search people"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
          />
          <div className="mt-3 max-h-80 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
            {filteredUsers.map((user) => (
              <label key={user.id} className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-700/40">
                <input type="checkbox" checked={selected.has(user.id)} onChange={() => toggleUser(user.id)} className="h-4 w-4" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-slate-900 dark:text-slate-100">{user.name}</div>
                  <div className="truncate text-xs text-slate-500">
                    {user.email} · {user.role}
                  </div>
                </div>
                {user.connectedEmail && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
                    {user.connectedEmail}
                  </span>
                )}
              </label>
            ))}
            {filteredUsers.length === 0 && <div className="px-3 py-4 text-sm text-slate-500">No people found.</div>}
          </div>
        </div>
      )}
    </div>
  );
};

export default GmailInboxPanel;
