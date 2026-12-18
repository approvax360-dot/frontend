import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { detailPage } from '../../components/detail/styles';
import DetailStickyHeader from '../../components/detail/DetailStickyHeader';
import MetaCell from '../../components/detail/MetaCell';
import SectionLabel from '../../components/detail/SectionLabel';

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
  locationId?: string | null;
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
  levelNames?: Record<string, string>;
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
  { key: 'denage', label: 'Denage' },
  { key: 'verify', label: 'Verify' },
  { key: 'customer', label: 'Customer' },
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

function statusLabel(status: string): string {
  switch (status) {
    case 'awaiting_denage':
      return 'Awaiting denage';
    case 'clarification':
      return 'Needs clarification';
    case 'awaiting_verify':
      return 'Awaiting verify';
    case 'verified':
      return 'Verified';
    case 'awaiting_customer':
      return 'Customer visit';
    case 'awaiting_creator_final':
      return 'Final close';
    case 'closed':
      return 'Closed';
    default:
      return status.replace(/_/g, ' ');
  }
}

const statusBadgeStyles: Record<string, string> = {
  awaiting_denage: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  clarification: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  awaiting_verify: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  verified: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
  awaiting_customer: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300',
  awaiting_creator_final: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300',
  closed: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
};

const statusAccentStyles: Record<string, string> = {
  awaiting_denage: 'bg-blue-500',
  clarification: 'bg-amber-500',
  awaiting_verify: 'bg-purple-500',
  verified: 'bg-emerald-500',
  awaiting_customer: 'bg-sky-500',
  awaiting_creator_final: 'bg-indigo-500',
  closed: 'bg-green-500',
};

/** Minimal journey line — same language as TaskJourney on Task Detail. */
function SnagJourney({ stage }: { stage: string }) {
  const order: string[] = STEPS.map((s) => s.key);
  const activeIdx = order.indexOf(stage === 'blocked' ? 'denage' : stage);

  return (
    <div className="mb-2.5 flex items-center gap-1 overflow-x-auto text-[12px]" title="Snag journey">
      {STEPS.map((s, i) => {
        const done = activeIdx > i || stage === 'closed';
        const current = s.key === stage;
        return (
          <div key={s.key} className="flex flex-shrink-0 items-center gap-1">
            {i > 0 && (
              <span className="text-slate-300 dark:text-slate-600" aria-hidden>
                &rsaquo;
              </span>
            )}
            <span
              className={`h-1.5 w-1.5 flex-shrink-0 rounded-full ${
                current
                  ? 'bg-violet-500 ring-2 ring-violet-100 dark:ring-violet-900/40'
                  : done
                    ? 'bg-emerald-500'
                    : 'bg-slate-200 dark:bg-slate-700'
              }`}
              aria-hidden
            />
            <span
              className={`max-w-[100px] truncate leading-none ${
                current
                  ? 'font-medium text-violet-600 dark:text-violet-300'
                  : done
                    ? 'text-slate-500 dark:text-slate-400'
                    : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {s.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

const SnagItemDetailPage = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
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
    return (
      <div className={`flex h-full items-center justify-center text-sm text-slate-500 ${detailPage.bg}`}>
        Loading…
      </div>
    );
  }
  if (!item) {
    return <div className="p-6 text-sm text-rose-600">{error || 'Not found'}</div>;
  }

  const stage = stageOf(item.status);
  const isAssignee = item.denagerId === me;
  const isApprover = item.approverId === me || item.createdById === me || isAdmin;
  const isCreator = item.createdById === me || isAdmin;
  const defectPhotos = (item.attachments || []).filter((a) => a.kind === 'defect');
  const projectBack = item.locationId
    ? `/pcs/projects/${item.projectId}/snag?unit=${item.locationId}`
    : `/pcs/projects/${item.projectId}/snag`;

  const waitingOn =
    item.status === 'awaiting_denage' || item.status === 'clarification'
      ? item.denager?.name || 'Unassigned denager'
      : item.status === 'awaiting_verify'
        ? item.approver?.name || item.createdBy?.name || 'Approver'
        : item.status === 'awaiting_creator_final'
          ? item.createdBy?.name || 'Creator'
          : null;

  const actionTitle =
    item.status === 'clarification'
      ? 'Clarify / densag again'
      : item.status === 'awaiting_denage'
        ? 'Denage'
        : item.status === 'awaiting_verify'
          ? 'Verify denage'
          : item.status === 'verified'
            ? `L${item.unitLevel || 2} verified`
            : item.status === 'awaiting_customer'
              ? 'Customer visit'
              : item.status === 'awaiting_creator_final'
                ? 'Creator final approval'
                : null;

  const activityCount = (item.iterations?.length || 0) + (item.decisions?.length || 0);

  return (
    <div className={`flex min-h-full flex-col ${detailPage.bg}`}>
      <DetailStickyHeader
        onBack={() => navigate(projectBack)}
        breadcrumb={
          <>
            <Link to="/pcs" className="hover:text-slate-800 dark:hover:text-slate-200 transition font-medium flex-shrink-0">
              Project Control
            </Link>
            <span className="text-slate-300 dark:text-slate-600 flex-shrink-0">/</span>
            <Link
              to={projectBack}
              className="hover:text-slate-800 dark:hover:text-slate-200 transition font-medium truncate max-w-[140px]"
            >
              {item.project?.name || 'Project'}
            </Link>
            <span className="text-slate-300 dark:text-slate-600 flex-shrink-0">/</span>
            <span className="font-medium text-slate-800 dark:text-slate-200 truncate" title={item.title}>
              {item.title}
            </span>
          </>
        }
      />

      <main
        className={`${detailPage.container} grid w-full flex-1 grid-cols-12 gap-6 pt-[100px] pb-8 sm:pt-[88px]`}
      >
        {/* Main column — understand → decide → execute */}
        <div className="col-span-12 flex min-w-0 flex-col pb-16 md:col-span-8 lg:pb-0">
          <div className="pb-5 pt-5">
            <SnagJourney stage={stage} />

            <h1 className={`${detailPage.title} break-words leading-tight`}>{item.title}</h1>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  statusBadgeStyles[item.status] ?? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${statusAccentStyles[item.status] ?? 'bg-slate-400'}`}
                />
                {statusLabel(item.status)}
              </span>
              {waitingOn && (
                <span className="text-xs text-slate-400">· Waiting on {waitingOn}</span>
              )}
            </div>

            {item.description && (
              <p className="mt-3 max-w-[70ch] text-sm leading-relaxed text-slate-600 whitespace-pre-wrap dark:text-slate-300">
                {item.description}
              </p>
            )}

            {error && (
              <div className="mt-4 rounded-lg border border-red-100 bg-red-50/80 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-200">
                {error}
              </div>
            )}

            <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
              <MetaCell label="Unit" emphasis="high">
                {item.location?.name || '—'}
              </MetaCell>
              <MetaCell label="Layer" emphasis="high">
                {item.levelNames?.[String(item.unitLevel || 1)] || `L${item.unitLevel || 1}`}
              </MetaCell>
              <MetaCell label="Category">
                {['mep', 'electrical', 'plumbing', 'mechanical'].includes(String(item.category || '').toLowerCase()) ? 'MEP' : 'Civil'}
              </MetaCell>
              <MetaCell label="Vendor" emphasis="low">
                {item.vendorName || '—'}
              </MetaCell>
              <MetaCell label="Creator">{item.createdBy?.name || '—'}</MetaCell>
              <MetaCell label="Denager" emphasis="high">
                {item.denager?.name || 'Unassigned'}
              </MetaCell>
              <MetaCell label="Approver">
                {item.approver?.name || item.createdBy?.name || '—'}
              </MetaCell>
            </div>

            {/* Current action — same placement as ActionButtons on task detail */}
            {actionTitle && item.status !== 'closed' && (
              <div className="mt-5 space-y-3">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{actionTitle}</p>

                {(item.status === 'awaiting_denage' || item.status === 'clarification') && (
                  <>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Only the assigned denager can submit. Photo required — creates a verify task.
                    </p>

                    {isApprover && (
                      <div className="flex flex-wrap items-end gap-2">
                        <div className="min-w-[12rem] flex-1">
                          <label className={detailPage.fieldLabel}>Assign denager</label>
                          <select
                            className={`mt-1 ${detailPage.fieldSelect}`}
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
                          className={detailPage.btnSecondary}
                        >
                          Assign
                        </button>
                      </div>
                    )}

                    {isAssignee && item.denagerId ? (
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
                          className="flex w-full items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-sm font-medium text-slate-500 transition hover:border-indigo-300 hover:text-slate-700 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400 dark:hover:border-indigo-500/50 dark:hover:text-slate-200"
                        >
                          {photoPreview ? (
                            <img
                              src={photoPreview}
                              alt="Proof"
                              className="max-h-44 rounded-lg object-contain"
                            />
                          ) : (
                            'Tap to take / choose photo (required)'
                          )}
                        </button>
                        <textarea
                          className={detailPage.fieldTextarea}
                          rows={2}
                          placeholder="What was fixed"
                          value={remarks}
                          onChange={(e) => setRemarks(e.target.value)}
                        />
                        <button
                          type="submit"
                          disabled={busy || !photoPath}
                          className={detailPage.btnPrimary}
                        >
                          Submit denage
                        </button>
                      </form>
                    ) : (
                      !isAssignee && (
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          Waiting for denager:{' '}
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {item.denager?.name || 'unassigned'}
                          </span>
                        </p>
                      )
                    )}
                  </>
                )}

                {item.status === 'awaiting_verify' && (
                  <>
                    {(item.iterations || []).slice(-1).map((it) => (
                      <div key={it.id} className="space-y-2">
                        <p className="text-sm text-slate-600 dark:text-slate-300">
                          #{it.sequence} · {it.denager?.name} · {it.remarks || '—'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {(it.attachments || []).map((a) => (
                            <a key={a.id} href={mediaUrl(a.url)} target="_blank" rel="noreferrer">
                              <img
                                src={mediaUrl(a.url)}
                                alt="Proof"
                                className="h-28 w-28 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                              />
                            </a>
                          ))}
                        </div>
                      </div>
                    ))}
                    {isApprover ? (
                      <div className="space-y-3">
                        <input
                          className={detailPage.fieldInput}
                          placeholder="Note (optional)"
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decide('pass')}
                            className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                          >
                            Pass
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decide('clarify')}
                            className={detailPage.btnSecondary}
                          >
                            Ask clarify
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decide('fail', { denagerId: item.denagerId })}
                            className="inline-flex items-center justify-center rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                          >
                            Snag again
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">
                        Waiting for {item.approver?.name || item.createdBy?.name} to verify.
                      </p>
                    )}
                  </>
                )}

                {item.status === 'verified' && isApprover && (
                  <>
                    {(item.unitLevel || 2) === 2 && (
                      <>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          L3 is optional. Skip to unlock customer, or keep L3 available for later.
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void customerReady('skip_l3_customer')}
                            className={detailPage.btnPrimary}
                          >
                            Skip L3 → customer ready
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void customerReady('close_layer')}
                            className={detailPage.btnSecondary}
                          >
                            Keep L3 available
                          </button>
                        </div>
                      </>
                    )}
                    {(item.unitLevel || 2) === 3 && (
                      <>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          L3 done. Mark this unit ready for customer snag.
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void customerReady('customer')}
                            className={detailPage.btnPrimary}
                          >
                            Ready for customer
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void customerReady('close_layer')}
                            className={detailPage.btnSecondary}
                          >
                            Close layer only
                          </button>
                        </div>
                      </>
                    )}
                  </>
                )}

                {item.status === 'awaiting_customer' && (
                  <>
                    <input
                      className={detailPage.fieldInput}
                      placeholder="Note (optional)"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void decide('accept')}
                        className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        Satisfied
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void decide('reject', { denagerId: item.denagerId })}
                        className="inline-flex items-center justify-center rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                      >
                        Not satisfied
                      </button>
                    </div>
                  </>
                )}

                {item.status === 'awaiting_creator_final' &&
                  (isCreator ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void decide('accept')}
                      className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      Final close
                    </button>
                  ) : (
                    <p className="text-sm text-slate-500">Waiting for {item.createdBy?.name}</p>
                  ))}
              </div>
            )}

            {item.status === 'closed' && (
              <div className="mt-5 rounded-lg border border-emerald-100 bg-emerald-50/80 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-900/20 dark:text-emerald-200">
                This snag is closed.
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800" />

          {/* Defect photos */}
          {defectPhotos.length > 0 && (
            <div className="pt-5 pb-2">
              <SectionLabel>Defect photo</SectionLabel>
              <div className="flex flex-wrap gap-2">
                {defectPhotos.map((a) => (
                  <a key={a.id} href={mediaUrl(a.url)} target="_blank" rel="noreferrer">
                    <img
                      src={mediaUrl(a.url)}
                      alt="Snag"
                      className="h-28 w-28 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                    />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar — soft panels like Comments / History on task detail */}
        <aside className="col-span-12 md:col-span-4">
          <div className="sticky top-[88px] z-20 space-y-4">
            <div className="rounded-xl border border-slate-100 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-800/40">
              <SectionLabel className="mb-2.5 px-1">
                Activity
                {activityCount > 0 && (
                  <span className="ml-1.5 font-normal normal-case tabular-nums text-slate-400">
                    ({activityCount})
                  </span>
                )}
              </SectionLabel>

              {activityCount === 0 ? (
                <p className="px-1 py-2 text-sm text-slate-400">No activity yet.</p>
              ) : (
                <ul className="max-h-[60vh] space-y-0 overflow-y-auto">
                  {(item.iterations || [])
                    .slice()
                    .reverse()
                    .map((it) => (
                      <li
                        key={it.id}
                        className="border-b border-slate-100 px-1 py-3 last:border-0 dark:border-slate-800"
                      >
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            Denage #{it.sequence}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {it.denager?.name} · {new Date(it.submittedAt).toLocaleString()}
                          </span>
                        </div>
                        {it.remarks && (
                          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{it.remarks}</p>
                        )}
                        {(it.attachments || []).length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {(it.attachments || []).map((a) => (
                              <a key={a.id} href={mediaUrl(a.url)} target="_blank" rel="noreferrer">
                                <img
                                  src={mediaUrl(a.url)}
                                  alt="proof"
                                  className="h-14 w-14 rounded-md border border-slate-200 object-cover dark:border-slate-700"
                                />
                              </a>
                            ))}
                          </div>
                        )}
                      </li>
                    ))}
                  {(item.decisions || [])
                    .slice()
                    .reverse()
                    .map((d) => (
                      <li
                        key={d.id}
                        className="border-b border-slate-100 px-1 py-3 last:border-0 dark:border-slate-800"
                      >
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <span className="text-sm font-semibold capitalize text-slate-900 dark:text-slate-100">
                            {d.decision.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {d.actor?.name} · {new Date(d.createdAt).toLocaleString()}
                          </span>
                        </div>
                        {d.reason && (
                          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{d.reason}</p>
                        )}
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
};

export default SnagItemDetailPage;
