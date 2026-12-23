import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import api from '../../services/api';
import { confirmDelete } from '../../components/Common/confirmDelete';

type SectionKey =
  | 'new_yesterday'
  | 'in_progress'
  | 'pending'
  | 'approaching'
  | 'due_today'
  | 'overdue'
  | 'resubmission'
  | 'approvals';

type MailSender = {
  id: string;
  email: string;
  name: string;
  workflow: string;
};

type OrgUser = {
  id: string;
  name: string;
  email: string;
  role?: string;
};

type AudienceMode = 'all' | 'selected';

type MailPackage = {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  enabled: boolean;
  timezone: string;
  sendHour: number;
  sendMinute: number;
  sections: SectionKey[];
  fromEmail: string;
  audienceMode: AudienceMode;
  audienceUserIds: string[];
  isSystem: boolean;
};

type Estimate = {
  poolSize: number;
  estimatedSeconds: number;
  estimatedLabel: string;
  startLocal: string;
  estimatedFinishLocal: string;
  timezone: string;
  mailerReady: boolean;
};

type DigestPreview = {
  empty: boolean;
  subject: string;
  sections: { key: string; label: string; count: number; items: { title: string; status: string; dueDate: string | null }[] }[];
};

type PackageForm = {
  name: string;
  description: string;
  enabled: boolean;
  timezone: string;
  sendHour: number;
  sendMinute: number;
  sections: SectionKey[];
  fromEmail: string;
  audienceMode: AudienceMode;
  audienceUserIds: string[];
};

const DEFAULT_SECTIONS: SectionKey[] = [
  'new_yesterday',
  'in_progress',
  'pending',
  'approaching',
  'due_today',
  'overdue',
  'resubmission',
  'approvals',
];

const EMPTY_FORM: PackageForm = {
  name: '',
  description: '',
  enabled: true,
  timezone: 'Asia/Kolkata',
  sendHour: 8,
  sendMinute: 30,
  sections: DEFAULT_SECTIONS,
  fromEmail: 'task@approvax360.cloud',
  audienceMode: 'all',
  audienceUserIds: [],
};

function scopeLabel(pkg: MailPackage, orgSize: number): string {
  if (pkg.audienceMode !== 'selected') return `All users (${orgSize})`;
  const n = pkg.audienceUserIds?.length || 0;
  return `${n} selected user${n === 1 ? '' : 's'}`;
}

function formFromPackage(pkg: MailPackage): PackageForm {
  return {
    name: pkg.name,
    description: pkg.description || '',
    enabled: pkg.enabled,
    timezone: pkg.timezone,
    sendHour: pkg.sendHour,
    sendMinute: pkg.sendMinute,
    sections: pkg.sections,
    fromEmail: pkg.fromEmail || 'task@approvax360.cloud',
    audienceMode: pkg.audienceMode === 'selected' ? 'selected' : 'all',
    audienceUserIds: pkg.audienceUserIds || [],
  };
}

const MailPackagesPage = () => {
  const [tab, setTab] = useState<'packages' | 'schedule' | 'preview'>('packages');
  const [packages, setPackages] = useState<MailPackage[]>([]);
  const [sectionLabels, setSectionLabels] = useState<Record<string, string>>({});
  const [sectionKeys, setSectionKeys] = useState<SectionKey[]>([]);
  const [senders, setSenders] = useState<MailSender[]>([]);
  const [users, setUsers] = useState<OrgUser[]>([]);
  const [poolSize, setPoolSize] = useState(0);
  const [selectedId, setSelectedId] = useState<string>('');
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [preview, setPreview] = useState<DigestPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<PackageForm>(EMPTY_FORM);
  const [userQuery, setUserQuery] = useState('');

  const selected = useMemo(
    () => packages.find((p) => p.id === selectedId) || packages[0] || null,
    [packages, selectedId],
  );

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || (u.role || '').toLowerCase().includes(q),
    );
  }, [users, userQuery]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/mail-packages');
      const list: MailPackage[] = (data.packages || []).map((pkg: MailPackage) => ({
        ...pkg,
        audienceMode: pkg.audienceMode === 'selected' ? 'selected' : 'all',
        audienceUserIds: Array.isArray(pkg.audienceUserIds) ? pkg.audienceUserIds : [],
      }));
      setPackages(list);
      setSectionLabels(data.sectionLabels || {});
      setSectionKeys(data.sectionKeys || DEFAULT_SECTIONS);
      setSenders(data.senders || []);
      setUsers(data.users || []);
      setPoolSize(data.poolSize || 0);
      setSelectedId((prev) => prev || list[0]?.id || '');
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Failed to load mail packages');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!selected?.id) return;
    api
      .get(`/mail-packages/${selected.id}/estimate`)
      .then((res) => setEstimate(res.data))
      .catch(() => setEstimate(null));
  }, [selected?.id, selected?.sendHour, selected?.sendMinute, selected?.audienceMode, selected?.audienceUserIds, poolSize]);

  const openCreate = () => {
    setEditingId(null);
    setUserQuery('');
    setForm({
      ...EMPTY_FORM,
      fromEmail: senders[0]?.email || EMPTY_FORM.fromEmail,
      sections: sectionKeys.length ? sectionKeys : DEFAULT_SECTIONS,
    });
    setEditorOpen(true);
  };

  const openEdit = (pkg: MailPackage) => {
    setEditingId(pkg.id);
    setSelectedId(pkg.id);
    setUserQuery('');
    setForm(formFromPackage(pkg));
    setEditorOpen(true);
  };

  const savePackage = async (e: FormEvent) => {
    e.preventDefault();
    if (form.audienceMode === 'selected' && form.audienceUserIds.length === 0) {
      setError('Select at least one user, or choose All users.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      if (editingId) {
        await api.put(`/mail-packages/${editingId}`, form);
      } else {
        await api.post('/mail-packages', form);
      }
      setEditorOpen(false);
      await load();
      setNotice(editingId ? 'Package setup saved.' : 'Package created.');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to save package');
    } finally {
      setSaving(false);
    }
  };

  const removePackage = async (pkg: MailPackage) => {
    const confirmed = await confirmDelete({ title: 'Delete mail package', itemName: pkg.name });
    if (!confirmed) return;
    try {
      await api.delete(`/mail-packages/${pkg.id}`);
      setSelectedId('');
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to delete package');
    }
  };

  const saveSchedule = async () => {
    if (!selected) return;
    setSaving(true);
    setError('');
    try {
      await api.put(`/mail-packages/${selected.id}`, {
        enabled: selected.enabled,
        timezone: selected.timezone,
        sendHour: selected.sendHour,
        sendMinute: selected.sendMinute,
        fromEmail: selected.fromEmail,
        audienceMode: selected.audienceMode,
        audienceUserIds: selected.audienceUserIds,
      });
      await load();
      setNotice('Schedule saved.');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to save schedule');
    } finally {
      setSaving(false);
    }
  };

  const loadPreview = async () => {
    if (!selected) return;
    try {
      const { data } = await api.get(`/mail-packages/${selected.id}/preview`);
      setPreview(data);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to preview');
    }
  };

  const sendNow = async (pkg: MailPackage) => {
    const scope = scopeLabel(pkg, poolSize);
    if (!window.confirm(`Trigger "${pkg.name}" now for ${scope}? Recipients with no items will be skipped.`)) return;
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post(`/mail-packages/${pkg.id}/send-now`);
      setNotice(`Triggered ${pkg.name}. Sent ${data.sent}, skipped ${data.skipped}, errors ${data.errors}.`);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Send failed');
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async (pkg: MailPackage) => {
    if (!window.confirm(`Send a test of "${pkg.name}" to your email only? This does not mail the full user pool.`)) return;
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post(`/mail-packages/${pkg.id}/send-test`);
      setNotice(
        data.empty
          ? `Test sent to ${data.to}. Your digest was empty, so the mail explains that a live run would skip you.`
          : `Test sent to ${data.to}.`,
      );
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Test send failed');
    } finally {
      setSaving(false);
    }
  };

  const updateSelected = (patch: Partial<MailPackage>) => {
    if (!selected) return;
    setPackages((prev) => prev.map((p) => (p.id === selected.id ? { ...p, ...patch } : p)));
  };

  const toggleFormUser = (id: string, checked: boolean) => {
    setForm((f) => ({
      ...f,
      audienceMode: 'selected',
      audienceUserIds: checked ? [...new Set([...f.audienceUserIds, id])] : f.audienceUserIds.filter((x) => x !== id),
    }));
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500">Loading mail packages…</div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-900">
      <header className="border-b border-slate-200 bg-white/90 px-4 py-4 dark:border-slate-800 dark:bg-slate-900/90 sm:px-6">
        <p className="text-xs uppercase tracking-wide text-slate-400">Admin · Permissions</p>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Mail packages</h1>
            <p className="text-sm text-slate-500">
              Edit the current setup, scope who receives each package, and trigger a test send.
            </p>
          </div>
          {tab === 'packages' && (
            <button
              type="button"
              onClick={openCreate}
              className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white"
            >
              Add package
            </button>
          )}
        </div>
        <div className="mt-3 inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800">
          {(
            [
              ['packages', 'Packages'],
              ['schedule', 'Schedule'],
              ['preview', 'Preview'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                if (id === 'preview') void loadPreview();
              }}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                tab === id ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <div className="mx-auto w-full max-w-5xl flex-1 overflow-auto px-4 py-4 sm:px-6">
        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>
        )}
        {notice && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div>
        )}

        {tab === 'packages' && (
          <ul className="space-y-2">
            {packages.map((pkg) => (
              <li
                key={pkg.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800"
              >
                <div>
                  <div className="font-medium text-slate-900 dark:text-slate-100">
                    {pkg.name}
                    {pkg.isSystem && (
                      <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] uppercase text-slate-500">
                        default
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500">
                    {pkg.enabled ? 'On' : 'Off'} · {pkg.fromEmail || 'task@approvax360.cloud'} ·{' '}
                    {String(pkg.sendHour).padStart(2, '0')}:
                    {String(pkg.sendMinute).padStart(2, '0')} {pkg.timezone} · {pkg.sections.length} sections ·{' '}
                    {scopeLabel(pkg, poolSize)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(pkg)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                  >
                    Edit setup
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void sendTest(pkg)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                  >
                    Send test to me
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void sendNow(pkg)}
                    className="rounded-lg border border-indigo-200 px-3 py-1.5 text-sm text-indigo-700"
                  >
                    Trigger
                  </button>
                  <button
                    type="button"
                    onClick={() => void removePackage(pkg)}
                    className="rounded-lg border border-rose-200 px-3 py-1.5 text-sm text-rose-600"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
            {packages.length === 0 && (
              <p className="text-sm text-slate-500">No packages yet. Add one, or restart the server to seed Morning package.</p>
            )}
          </ul>
        )}

        {tab === 'schedule' && selected && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
            <div>
              <label className="text-xs text-slate-500">Package</label>
              <select
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                value={selected.id}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selected.enabled}
                onChange={(e) => updateSelected({ enabled: e.target.checked })}
              />
              Enabled
            </label>
            <div>
              <label className="text-xs text-slate-500">From email</label>
              <select
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                value={selected.fromEmail || senders[0]?.email || ''}
                onChange={(e) => updateSelected({ fromEmail: e.target.value })}
              >
                {senders.map((s) => (
                  <option key={s.email} value={s.email}>
                    {s.name} · {s.email}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="text-xs text-slate-500">Hour</label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                  value={selected.sendHour}
                  onChange={(e) => updateSelected({ sendHour: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="text-xs text-slate-500">Minute</label>
                <input
                  type="number"
                  min={0}
                  max={59}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                  value={selected.sendMinute}
                  onChange={(e) => updateSelected({ sendMinute: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="text-xs text-slate-500">Timezone</label>
                <input
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                  value={selected.timezone}
                  onChange={(e) => updateSelected({ timezone: e.target.value })}
                />
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700">
              <div className="text-xs text-slate-500">User scope</div>
              <div className="mt-1 font-medium text-slate-800 dark:text-slate-100">{scopeLabel(selected, poolSize)}</div>
              <button
                type="button"
                onClick={() => openEdit(selected)}
                className="mt-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              >
                Edit scope
              </button>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-900">
              <div>
                User pool: <strong>{estimate?.poolSize ?? (selected.audienceMode === 'selected' ? selected.audienceUserIds.length : poolSize)}</strong>{' '}
                scoped users
              </div>
              <div>
                Starts at <strong>{estimate?.startLocal}</strong> {estimate?.timezone}
              </div>
              <div>
                Estimated to finish by <strong>{estimate?.estimatedFinishLocal}</strong> ({estimate?.estimatedLabel})
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Mailer {estimate?.mailerReady ? 'ready' : 'not configured — set RESEND_API_KEY'}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveSchedule()}
                className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                Save schedule
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void sendTest(selected)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                Send test to me
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void sendNow(selected)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                Trigger now
              </button>
            </div>
          </div>
        )}

        {tab === 'preview' && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
            {selected && (
              <select
                className="mb-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                value={selected.id}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setPreview(null);
                }}
              >
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
            <div className="mb-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void loadPreview()}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              >
                Refresh preview
              </button>
              {selected && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void sendTest(selected)}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
                >
                  Send test to me
                </button>
              )}
            </div>
            {!preview ? (
              <p className="text-sm text-slate-500">Open this tab to preview your own daily work summary.</p>
            ) : preview.empty ? (
              <p className="text-sm text-slate-500">No items for you today — a live send would skip you. Use Send test to me to still receive a test mail.</p>
            ) : (
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{preview.subject}</p>
                <div className="mt-3 space-y-3">
                  {preview.sections.map((s) => (
                    <div key={s.key}>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        {s.label} ({s.count})
                      </h3>
                      <ul className="mt-1 space-y-1">
                        {s.items.map((item, i) => (
                          <li key={i} className="text-sm text-slate-700 dark:text-slate-200">
                            {item.title}
                            <span className="text-xs text-slate-400">
                              {' '}
                              · {item.status}
                              {item.dueDate ? ` · ${item.dueDate}` : ''}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={savePackage}
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800"
          >
            <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-700">
              <h2 className="text-sm font-semibold">{editingId ? 'Edit package setup' : 'Add package'}</h2>
              <p className="text-xs text-slate-500">
                Morning package defaults to all users. Narrow the scope here when you want a smaller send.
              </p>
            </div>
            <div className="flex-1 overflow-auto px-4 py-3">
              <input
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                placeholder="Package name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
              <textarea
                className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                placeholder="Description"
                rows={2}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
              <label className="mt-3 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(e) => setForm((f) => ({ ...f, enabled: e.target.checked }))}
                />
                Enabled
              </label>
              <label className="mt-3 block text-xs text-slate-500">From email</label>
              <select
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                value={form.fromEmail}
                onChange={(e) => setForm((f) => ({ ...f, fromEmail: e.target.value }))}
              >
                {senders.map((s) => (
                  <option key={s.email} value={s.email}>
                    {s.name} · {s.email}
                  </option>
                ))}
              </select>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <div>
                  <label className="text-xs text-slate-500">Hour</label>
                  <input
                    type="number"
                    min={0}
                    max={23}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                    value={form.sendHour}
                    onChange={(e) => setForm((f) => ({ ...f, sendHour: Number(e.target.value) }))}
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500">Minute</label>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                    value={form.sendMinute}
                    onChange={(e) => setForm((f) => ({ ...f, sendMinute: Number(e.target.value) }))}
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500">Timezone</label>
                  <input
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                    value={form.timezone}
                    onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
                  />
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {sectionKeys.map((key) => (
                  <label key={key} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.sections.includes(key)}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          sections: e.target.checked
                            ? [...f.sections, key]
                            : f.sections.filter((s) => s !== key),
                        }))
                      }
                    />
                    {sectionLabels[key] || key}
                  </label>
                ))}
              </div>

              <div className="mt-4 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">User scope</div>
                <div className="mt-2 flex flex-wrap gap-3 text-sm">
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="audience"
                      checked={form.audienceMode === 'all'}
                      onChange={() => setForm((f) => ({ ...f, audienceMode: 'all' }))}
                    />
                    All active users ({users.length})
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="audience"
                      checked={form.audienceMode === 'selected'}
                      onChange={() => setForm((f) => ({ ...f, audienceMode: 'selected' }))}
                    />
                    Selected users
                  </label>
                </div>
                {form.audienceMode === 'selected' && (
                  <div className="mt-3">
                    <input
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                      placeholder="Search name or email"
                      value={userQuery}
                      onChange={(e) => setUserQuery(e.target.value)}
                    />
                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      <button
                        type="button"
                        className="rounded border border-slate-200 px-2 py-1"
                        onClick={() => setForm((f) => ({ ...f, audienceUserIds: users.map((u) => u.id) }))}
                      >
                        Select all
                      </button>
                      <button
                        type="button"
                        className="rounded border border-slate-200 px-2 py-1"
                        onClick={() => setForm((f) => ({ ...f, audienceUserIds: [] }))}
                      >
                        Clear
                      </button>
                      <span className="self-center text-slate-500">{form.audienceUserIds.length} selected</span>
                    </div>
                    <ul className="mt-2 max-h-48 overflow-auto rounded-lg border border-slate-200 dark:border-slate-700">
                      {filteredUsers.map((u) => (
                        <li key={u.id} className="border-b border-slate-100 px-3 py-2 last:border-b-0 dark:border-slate-700">
                          <label className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              checked={form.audienceUserIds.includes(u.id)}
                              onChange={(e) => toggleFormUser(u.id, e.target.checked)}
                            />
                            <span className="min-w-0">
                              <span className="block truncate font-medium text-slate-800 dark:text-slate-100">{u.name}</span>
                              <span className="block truncate text-xs text-slate-500">
                                {u.email}
                                {u.role ? ` · ${u.role}` : ''}
                              </span>
                            </span>
                          </label>
                        </li>
                      ))}
                      {filteredUsers.length === 0 && (
                        <li className="px-3 py-2 text-xs text-slate-500">No users match this search.</li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 px-4 py-3 dark:border-slate-700">
              <button type="button" className="rounded-lg px-3 py-2 text-sm" onClick={() => setEditorOpen(false)}>
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default MailPackagesPage;
