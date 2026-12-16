import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

type Person = { id: string; name: string; email: string };

type Decision = {
  id: string;
  level: number;
  decision: string;
  reason?: string | null;
  createdAt: string;
  actor?: { name: string };
};

type Iteration = {
  id: string;
  sequence: number;
  remarks?: string | null;
  submittedAt: string;
  denager?: { name: string };
  attachments?: { id: string; url: string; kind: string }[];
};

type SnagDetail = {
  id: string;
  title: string;
  description?: string | null;
  vendorName?: string | null;
  status: string;
  currentLevel: number;
  unitLevel?: number;
  category: string;
  projectId: string;
  createdById: string;
  denagerId?: string | null;
  approverId?: string | null;
  project?: { name: string };
  location?: { name: string; type: string };
  createdBy?: Person;
  denager?: Person | null;
  approver?: Person | null;
  iterations?: Iteration[];
  decisions?: Decision[];
  attachments?: { id: string; url: string; kind: string }[];
  denagers?: { userId: string; user: Person }[];
  unitProgress?: {
    layers: { level: number; label: string; enabled: boolean; done: boolean }[];
  };
};

const MEDIA_BASE = (import.meta as any).env?.VITE_API_URL?.replace(/\/api\/?$/, '') || '';

function mediaUrl(path: string) {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return `${MEDIA_BASE}/${path.replace(/^\//, '')}`;
}

async function uploadPhoto(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await api.post('/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.path as string;
}

const STEPS = [
  { key: 'denage', label: '1 · Denage' },
  { key: 'verify', label: '2 · Verify' },
  { key: 'customer', label: '3 · Customer' },
  { key: 'closed', label: 'Done' },
] as const;

function stageOf(status: string): (typeof STEPS)[number]['key'] | 'blocked' {
  if (status === 'closed') return 'closed';
  if (status === 'awaiting_denage' || status === 'clarification') return 'denage';
  if (status === 'awaiting_verify') return 'verify';
  if (status === 'verified' || status === 'awaiting_customer' || status === 'awaiting_creator_final') {
    return 'customer';
  }
  return 'blocked';
}

const SnagItemDetailPage = () => {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const me = user?.id || '';
  const isAdmin = user?.role === 'admin' || !!user?.isSuperAdmin;

  const [item, setItem] = useState<SnagDetail | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [remarks, setRemarks] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoPath, setPhotoPath] = useState('');
  const [assignId, setAssignId] = useState('');
  const cameraRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/snag/items/${id}`);
      setItem(data);
      setAssignId(data.denagerId || '');
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Failed to load snag');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const onPickPhoto = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const path = await uploadPhoto(file);
      setPhotoPath(path);
      setPhotoPreview(URL.createObjectURL(file));
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Photo upload failed');
    } finally {
      setBusy(false);
    }
  };

  const submitDenage = async (e: FormEvent) => {
    e.preventDefault();
    if (!photoPath) {
      setError('Photo is mandatory');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.post(`/snag/items/${id}/proof`, {
        remarks: remarks.trim() || undefined,
        photoUrl: photoPath,
      });
      setRemarks('');
      setPhotoPath('');
      setPhotoPreview('');
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Denage submit failed');
    } finally {
      setBusy(false);
    }
  };

  const decide = async (action: string, extra?: Record<string, unknown>) => {
    setBusy(true);
    setError('');
    try {
      await api.post(`/snag/items/${id}/decide`, {
        action,
        reason: reason.trim() || undefined,
        ...extra,
      });
      setReason('');
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const assignDenager = async () => {
    if (!assignId) return;
    setBusy(true);
    try {
      await api.put(`/snag/items/${id}/assign`, { denagerId: assignId });
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Assign failed');
    } finally {
      setBusy(false);
    }
  };

  const customerReady = async (mode: 'customer' | 'close' | 'close_layer' | 'skip_l3_customer') => {
    setBusy(true);
    try {
      await api.post(`/snag/items/${id}/customer-ready`, { mode });
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="flex h-full items-center justify-center text-sm text-ink-caption">Loading…</div>;
  }
  if (!item) {
    return <div className="p-6 text-sm text-rose-600">{error || 'Not found'}</div>;
  }

  const stage = stageOf(item.status);
  const isAssignee = item.denagerId === me;
  const isApprover = item.approverId === me || item.createdById === me || isAdmin;
  const isCreator = item.createdById === me || isAdmin;
  const defectPhotos = (item.attachments || []).filter((a) => a.kind === 'defect');

  return (
    <div className="flex h-full min-h-0 flex-col overflow-auto bg-surface">
      <div className="border-b border-border-subtle bg-surface-raised px-4 py-3 sm:px-6">
        <Link
          to={`/snag/projects/${item.projectId}`}
          className="text-xs font-medium text-primary hover:underline"
        >
          ← {item.project?.name || 'Project'}
        </Link>
        <h1 className="mt-1 text-lg font-semibold text-ink-primary">{item.title}</h1>
        <p className="text-sm text-ink-secondary">
          Unit layer <strong>L{item.unitLevel || 1}</strong> · {item.location?.type}:{' '}
          {item.location?.name} · {item.category}
          {item.vendorName ? ` · Vendor: ${item.vendorName}` : ''}
        </p>
        <p className="mt-1 text-xs text-ink-caption">
          Created by {item.createdBy?.name || '—'} · Denager {item.denager?.name || 'unassigned'} ·
          Approver {item.approver?.name || item.createdBy?.name || '—'}
        </p>
      </div>

      <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-4 sm:px-6">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        <ol className="flex flex-wrap gap-2">
          {STEPS.map((s) => {
            const order = STEPS.map((x) => x.key);
            const activeIdx = order.indexOf(stage === 'blocked' ? 'denage' : stage);
            const i = order.indexOf(s.key);
            const done = activeIdx > i || stage === 'closed';
            const current = s.key === stage;
            return (
              <li
                key={s.key}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                  current
                    ? 'bg-primary text-white'
                    : done
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {s.label}
              </li>
            );
          })}
        </ol>

        {defectPhotos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {defectPhotos.map((a) => (
              <a key={a.id} href={mediaUrl(a.url)} target="_blank" rel="noreferrer">
                <img
                  src={mediaUrl(a.url)}
                  alt="Snag"
                  className="h-24 w-24 rounded-lg object-cover border border-border-subtle"
                />
              </a>
            ))}
          </div>
        )}

        {item.description && (
          <p className="text-sm text-ink-secondary whitespace-pre-wrap">{item.description}</p>
        )}

        {/* Level 1 — Denage (assigned only) */}
        {(item.status === 'awaiting_denage' || item.status === 'clarification') && (
          <section className="space-y-4 rounded-xl border border-border-subtle bg-surface-raised p-4">
            <h2 className="text-sm font-semibold text-ink-primary">
              {item.status === 'clarification' ? 'Clarify / densag again' : 'Denage'}
            </h2>
            <p className="text-xs text-ink-caption">
              Only the assigned denager can submit. Photo is mandatory. Submit creates a verify task for
              the approver.
            </p>

            {isApprover && (
              <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border-subtle bg-surface p-3">
                <div className="min-w-[12rem] flex-1">
                  <label className="text-xs text-ink-caption">Assign denager</label>
                  <select
                    className="mt-1 w-full rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm"
                    value={assignId}
                    onChange={(e) => setAssignId(e.target.value)}
                  >
                    <option value="">Select…</option>
                    {(item.denagers || []).map((d) => (
                      <option key={d.userId} value={d.userId}>
                        {d.user.name}
                        {d.userId === item.denagerId ? ' (current)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  disabled={busy || !assignId}
                  onClick={() => void assignDenager()}
                  className="rounded-lg border border-border-subtle px-3 py-2 text-sm"
                >
                  Assign
                </button>
              </div>
            )}

            {isAssignee && item.denagerId && (
              <form onSubmit={submitDenage} className="space-y-3">
                <input
                  ref={cameraRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => void onPickPhoto(e.target.files?.[0] || null)}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => cameraRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border-subtle bg-surface px-4 py-8 text-sm font-medium text-ink-primary"
                >
                  {photoPreview ? (
                    <img src={photoPreview} alt="Proof" className="max-h-40 rounded-lg object-contain" />
                  ) : (
                    'Tap to take / choose photo (required)'
                  )}
                </button>
                <textarea
                  className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                  rows={2}
                  placeholder="What was fixed"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
                <button
                  type="submit"
                  disabled={busy || !photoPath}
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  Submit denage → creates verify task
                </button>
              </form>
            )}

            {!isAssignee && (
              <p className="text-sm text-ink-secondary">
                Only assigned denager can densag this. Waiting for:{' '}
                <strong>{item.denager?.name || 'unassigned'}</strong>
              </p>
            )}
          </section>
        )}

        {/* Level 2 — Verify (approver/creator) — completes task */}
        {item.status === 'awaiting_verify' && (
          <section className="rounded-xl border border-border-subtle bg-surface-raised p-4">
            <h2 className="text-sm font-semibold text-ink-primary">Verify denage</h2>
            <p className="mt-1 text-xs text-ink-caption">
              Approver / creator only. Pass unlocks next. Fail / snag again keeps same denager for
              re-assign. Clarify stays here until densag again. Verifying completes the task.
            </p>
            {(item.iterations || []).slice(-1).map((it) => (
              <div key={it.id} className="mt-3 space-y-2">
                <p className="text-sm text-ink-secondary">
                  #{it.sequence} · {it.denager?.name} · {it.remarks || '—'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(it.attachments || []).map((a) => (
                    <a key={a.id} href={mediaUrl(a.url)} target="_blank" rel="noreferrer">
                      <img
                        src={mediaUrl(a.url)}
                        alt="Proof"
                        className="h-28 w-28 rounded-lg object-cover border border-border-subtle"
                      />
                    </a>
                  ))}
                </div>
              </div>
            ))}
            {isApprover ? (
              <>
                <input
                  className="mt-3 w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                  placeholder="Note (optional)"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void decide('pass')}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white"
                  >
                    Pass
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void decide('clarify')}
                    className="rounded-lg border border-border-subtle px-4 py-2 text-sm"
                  >
                    Ask clarify
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void decide('fail', { denagerId: item.denagerId })}
                    className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white"
                  >
                    Snag again
                  </button>
                </div>
              </>
            ) : (
              <p className="mt-3 text-sm text-ink-secondary">
                Waiting for {item.approver?.name || item.createdBy?.name} to verify.
              </p>
            )}
          </section>
        )}

        {/* After L2/L3 verify — next unit layer options */}
        {item.status === 'verified' && isApprover && (
          <section className="rounded-xl border border-border-subtle bg-surface-raised p-4">
            <h2 className="text-sm font-semibold text-ink-primary">
              L{item.unitLevel || 2} verified
            </h2>
            {(item.unitLevel || 2) === 2 && (
              <>
                <p className="mt-1 text-xs text-ink-caption">
                  L3 is optional. Skip L3 to unlock customer, or close this row and create an L3 snag
                  on the unit later.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void customerReady('skip_l3_customer')}
                    className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white"
                  >
                    Skip L3 → customer ready
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void customerReady('close_layer')}
                    className="rounded-lg border border-border-subtle px-4 py-2 text-sm"
                  >
                    Keep L3 available (close this snag)
                  </button>
                </div>
              </>
            )}
            {(item.unitLevel || 2) === 3 && (
              <>
                <p className="mt-1 text-xs text-ink-caption">
                  L3 done. Mark this unit ready for customer snag.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void customerReady('customer')}
                    className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white"
                  >
                    Ready for customer
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void customerReady('close_layer')}
                    className="rounded-lg border border-border-subtle px-4 py-2 text-sm"
                  >
                    Close layer only
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {item.status === 'awaiting_customer' && (
          <section className="rounded-xl border border-border-subtle bg-surface-raised p-4">
            <h2 className="text-sm font-semibold text-ink-primary">Customer visit</h2>
            <p className="mt-1 text-xs text-ink-caption">Is the customer satisfied?</p>
            <input
              className="mt-3 w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
              placeholder="Note (optional)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void decide('accept')}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white"
              >
                Satisfied
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void decide('reject', { denagerId: item.denagerId })}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white"
              >
                Not satisfied — densag again
              </button>
            </div>
          </section>
        )}

        {item.status === 'awaiting_creator_final' && (
          <section className="rounded-xl border border-border-subtle bg-surface-raised p-4">
            <h2 className="text-sm font-semibold text-ink-primary">Creator final approval</h2>
            <p className="mt-1 text-xs text-ink-caption">Customer accepted. Creator confirms to close.</p>
            {isCreator ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void decide('accept')}
                className="mt-3 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white"
              >
                Final close
              </button>
            ) : (
              <p className="mt-2 text-sm text-ink-secondary">Waiting for {item.createdBy?.name}</p>
            )}
          </section>
        )}

        {item.status === 'closed' && (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            Closed.
          </p>
        )}

        <section>
          <h2 className="mb-2 text-sm font-semibold text-ink-primary">Denage history</h2>
          <ul className="space-y-2">
            {(item.iterations || []).map((it) => (
              <li key={it.id} className="rounded-lg border border-border-subtle px-3 py-2 text-sm">
                <div className="font-medium">
                  #{it.sequence} · {it.denager?.name} · {new Date(it.submittedAt).toLocaleString()}
                </div>
                {it.remarks && <p className="text-ink-secondary">{it.remarks}</p>}
                <div className="mt-1 flex flex-wrap gap-2">
                  {(it.attachments || []).map((a) => (
                    <a key={a.id} href={mediaUrl(a.url)} target="_blank" rel="noreferrer">
                      <img
                        src={mediaUrl(a.url)}
                        alt="proof"
                        className="h-16 w-16 rounded object-cover"
                      />
                    </a>
                  ))}
                </div>
              </li>
            ))}
            {(item.iterations || []).length === 0 && (
              <p className="text-xs text-ink-caption">No denage yet.</p>
            )}
          </ul>
        </section>
      </div>
    </div>
  );
};

export default SnagItemDetailPage;
