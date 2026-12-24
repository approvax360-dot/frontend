import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { detailPage } from '../../components/detail/styles';
import DetailStickyHeader from '../../components/detail/DetailStickyHeader';
import MetaCell from '../../components/detail/MetaCell';
import SectionLabel from '../../components/detail/SectionLabel';
import { stampGeoPhoto, startGeoFix, type GeoFix, type PhotoGeo } from './geoStamp';
import { invalidateSnagProject } from './snagProjectCache';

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
  attachments?: SnagPhoto[];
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
  attachments?: SnagPhoto[];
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

/** Snag photos are stored on Cloudinary; returns the hosted URL. */
async function uploadPhoto(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await api.post('/snag/photos', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.url as string;
}

type SnagPhoto = {
  id: string;
  url: string;
  kind: string;
  latitude?: number | null;
  longitude?: number | null;
  geoAccuracy?: number | null;
  capturedAt?: string | null;
};

/** Photo thumbnail with its geotag (opens Google Maps) when the camera recorded one. */
function GeoPhoto({ photo, alt, className }: { photo: SnagPhoto; alt: string; className: string }) {
  const hasGeo = photo.latitude != null && photo.longitude != null;
  return (
    <div className="flex flex-col gap-1">
      <a href={mediaUrl(photo.url)} target="_blank" rel="noreferrer">
        <img src={mediaUrl(photo.url)} alt={alt} className={className} />
      </a>
      {hasGeo && (
        <a
          href={`https://www.google.com/maps?q=${photo.latitude},${photo.longitude}`}
          target="_blank"
          rel="noreferrer"
          title={photo.capturedAt ? `Taken ${new Date(photo.capturedAt).toLocaleString()}` : undefined}
          className="text-[10px] font-medium text-indigo-600 hover:underline dark:text-indigo-300"
        >
          📍 {photo.latitude!.toFixed(5)}, {photo.longitude!.toFixed(5)}
          {photo.geoAccuracy != null ? ` ±${Math.round(photo.geoAccuracy)}m` : ''}
        </a>
      )}
    </div>
  );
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
  const [searchParams, setSearchParams] = useSearchParams();
  const [denageOpen, setDenageOpen] = useState(searchParams.get('denage') === '1');
  const [photoGeo, setPhotoGeo] = useState<PhotoGeo | null>(null);
  const geoFixRef = useRef<Promise<GeoFix | null> | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const closeDenage = () => {
    setDenageOpen(false);
    if (searchParams.has('denage')) {
      const next = new URLSearchParams(searchParams);
      next.delete('denage');
      setSearchParams(next, { replace: true });
    }
  };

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

  const openCamera = () => {
    geoFixRef.current = startGeoFix();
    cameraRef.current?.click();
  };

  const onPickPhoto = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const stamped = await stampGeoPhoto(
        file,
        [item?.project?.name, item?.location?.name].filter(Boolean).join(' · '),
        geoFixRef.current ?? undefined,
      );
      geoFixRef.current = null;
      const path = await uploadPhoto(stamped.file);
      setPhotoPath(path);
      setPhotoGeo(stamped.geo);
      if (stamped.geoWarning) setError(`Photo saved without location: ${stamped.geoWarning}`);
      setPhotoPreview(URL.createObjectURL(stamped.file));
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
        photoGeo: photoGeo || undefined,
      });
      setRemarks('');
      setPhotoPath('');
      setPhotoPreview('');
      setPhotoGeo(null);
      closeDenage();
      invalidateSnagProject(item?.projectId);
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
      invalidateSnagProject(item?.projectId);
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
      closeDenage();
      invalidateSnagProject(item?.projectId);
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
      invalidateSnagProject(item?.projectId);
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
  const isAssignee = !!item.denagerId && item.denagerId === me;
  const inDenageStage = item.status === 'awaiting_denage' || item.status === 'clarification';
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

            <div className="flex flex-wrap items-start justify-between gap-3">
              <h1 className={`${detailPage.title} min-w-0 flex-1 break-words leading-tight`}>{item.title}</h1>
              {inDenageStage && (isAssignee || isApprover) && (
                <button
                  type="button"
                  onClick={() => setDenageOpen(true)}
                  className={
                    isAssignee
                      ? 'inline-flex shrink-0 items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-amber-500/30 ring-1 ring-amber-600/20 transition hover:bg-amber-600 active:scale-[0.98]'
                      : 'inline-flex shrink-0 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800 transition hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-900/20 dark:text-amber-200'
                  }
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h1.5l1-2h9l1 2H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <circle cx="12" cy="13" r="3.5" />
                  </svg>
                  {isAssignee ? (item.status === 'clarification' ? 'Denage again' : 'Denage') : item.denagerId ? 'Reassign denager' : 'Assign denager'}
                </button>
              )}
            </div>

            {item.description && (
              <p className="mt-2 max-w-[70ch] text-sm leading-relaxed text-slate-600 whitespace-pre-wrap dark:text-slate-300">
                {item.description}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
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

                {inDenageStage && (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {isAssignee ? (
                      <>
                        Use the <span className="font-semibold text-amber-700 dark:text-amber-300">Denage</span> button next to the title to submit the fix with a photo.
                      </>
                    ) : (
                      <>
                        Waiting for denager:{' '}
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {item.denager?.name || 'unassigned'}
                        </span>
                      </>
                    )}
                  </p>
                )}

                {denageOpen && inDenageStage && (
                  <div
                    className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
                    onClick={closeDenage}
                  >
                  <div
                    role="dialog"
                    aria-modal="true"
                    className="max-h-[92vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl dark:bg-slate-900 sm:rounded-2xl"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                          {item.status === 'clarification' ? 'Clarify / denage again' : 'Denage'}
                        </p>
                        <h2 className="mt-0.5 break-words text-base font-semibold text-slate-900 dark:text-slate-100">{item.title}</h2>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {item.location?.name || ''} · Only the assigned denager can submit. Photo required — creates a verify task.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={closeDenage}
                        aria-label="Close"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                      >
                        ✕
                      </button>
                    </div>

                    {error && (
                      <div className="rounded-lg border border-red-100 bg-red-50/80 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-200">
                        {error}
                      </div>
                    )}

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
                          onClick={openCamera}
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
                          className="w-full rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-600 disabled:opacity-50"
                        >
                          {busy ? 'Submitting…' : 'Submit denage'}
                        </button>
                      </form>
                    ) : (
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Current denager:{' '}
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {item.denager?.name || 'unassigned'}
                        </span>
                      </p>
                    )}
                  </div>
                  </div>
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
                            <GeoPhoto
                              key={a.id}
                              photo={a}
                              alt="Proof"
                              className="h-28 w-28 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                            />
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
                  <GeoPhoto
                    key={a.id}
                    photo={a}
                    alt="Snag"
                    className="h-28 w-28 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                  />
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
                              <GeoPhoto
                                key={a.id}
                                photo={a}
                                alt="proof"
                                className="h-14 w-14 rounded-md border border-slate-200 object-cover dark:border-slate-700"
                              />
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
