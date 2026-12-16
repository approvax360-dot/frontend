import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

type Member = {
  id: string;
  userId: string;
  enrolled: boolean;
  isSnagger: boolean;
  isDenager: boolean;
  isCustomer: boolean;
  isLevel2: boolean;
  user: { id: string; name: string; email: string };
};

type Location = {
  id: string;
  name: string;
  type: string;
  parentId?: string | null;
};

type SnagItem = {
  id: string;
  title: string;
  status: string;
  currentLevel: number;
  unitLevel?: number;
  category: string;
  vendorName?: string | null;
  createdById?: string;
  location?: { id: string; name: string; type: string };
  createdBy?: { id?: string; name: string };
  denager?: { name: string } | null;
  approver?: { name: string } | null;
};

type UnitLayer = {
  level: number;
  label: string;
  enabled: boolean;
  done: boolean;
  optional?: boolean;
};

type UnitProgress = {
  level1Done: boolean;
  level2Done: boolean;
  level3Done: boolean;
  level3Skipped: boolean;
  customerReady: boolean;
  customerDone: boolean;
  layers: UnitLayer[];
};

type OrgUser = { id: string; name: string; email: string };

const STATUS_LABEL: Record<string, string> = {
  awaiting_denage: 'Under denage',
  clarification: 'Clarify',
  awaiting_verify: 'Waiting approval',
  verified: 'Verified',
  awaiting_customer: 'Customer visit',
  awaiting_creator_final: 'Creator final',
  closed: 'Closed',
  rejected: 'Rejected',
};

const STATUS_CHIP: Record<string, string> = {
  awaiting_denage: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  clarification: 'bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200',
  awaiting_verify: 'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200',
  verified: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200',
  awaiting_customer: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200',
  awaiting_creator_final: 'bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200',
  closed: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  rejected: 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200',
};

function waitingOnLabel(item: SnagItem): string {
  switch (item.status) {
    case 'awaiting_denage':
    case 'clarification':
      return item.denager?.name ? `Denage · ${item.denager.name}` : 'Denage · unassigned';
    case 'awaiting_verify':
      return item.approver?.name
        ? `Approval · ${item.approver.name}`
        : item.createdBy?.name
          ? `Approval · ${item.createdBy.name}`
          : 'Approval';
    case 'verified':
      return 'Next layer';
    case 'awaiting_customer':
      return 'Customer';
    case 'awaiting_creator_final':
      return item.createdBy?.name ? `Creator · ${item.createdBy.name}` : 'Creator';
    case 'closed':
      return '—';
    default:
      return STATUS_LABEL[item.status] || item.status;
  }
}

function levelLabel(level?: number) {
  if (level === 4) return 'Customer';
  return `L${level || 1}`;
}

async function uploadPhoto(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await api.post('/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.path as string;
}

const SnagProjectDetailPage = () => {
  const { projectId = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || !!user?.isSuperAdmin;

  const [projectName, setProjectName] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [items, setItems] = useState<SnagItem[]>([]);
  const [unitProgress, setUnitProgress] = useState<Record<string, UnitProgress>>({});
  const [orgUsers, setOrgUsers] = useState<OrgUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'snags' | 'units' | 'people'>('snags');
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStage, setFilterStage] = useState('all');
  const [filterLevel, setFilterLevel] = useState('all');
  const [filterUnit, setFilterUnit] = useState('all');

  const [locName, setLocName] = useState('');
  const [locType, setLocType] = useState('unit');
  const [locParentId, setLocParentId] = useState('');
  const [snagTitle, setSnagTitle] = useState('');
  const [snagDesc, setSnagDesc] = useState('');
  const [snagCategory, setSnagCategory] = useState('civil');
  const [snagLocationId, setSnagLocationId] = useState('');
  const [snagUnitLevel, setSnagUnitLevel] = useState(1);
  const [snagDenagerId, setSnagDenagerId] = useState('');
  const [snagApproverId, setSnagApproverId] = useState('');
  const [snagVendor, setSnagVendor] = useState('');
  const [photoPath, setPhotoPath] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [addUserId, setAddUserId] = useState('');
  const [busy, setBusy] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/snag/projects/${projectId}`);
      setProjectName(data.project?.name || 'Project');
      setMembers(data.members || []);
      setLocations(data.locations || []);
      setItems(data.items || []);
      setUnitProgress(data.unitProgress || {});
      if (isAdmin) {
        const u = await api.get('/users');
        setOrgUsers(
          (Array.isArray(u.data) ? u.data : []).map((x: any) => ({
            id: x.id,
            name: x.name || x.email,
            email: x.email || '',
          })),
        );
      }
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Failed to load project');
    } finally {
      setLoading(false);
    }
  }, [projectId, isAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

  const parentOptions = useMemo(
    () => locations.filter((l) => l.type !== 'area' && l.type !== 'unit'),
    [locations],
  );

  const unitLike = useMemo(
    () => locations.filter((l) => l.type === 'unit' || l.type === 'lobby' || l.type === 'area'),
    [locations],
  );

  const denagers = useMemo(
    () => members.filter((m) => m.enrolled && m.isDenager),
    [members],
  );

  const enrolledPeople = useMemo(
    () => members.filter((m) => m.enrolled),
    [members],
  );

  const selectedUnitLayers = useMemo(() => {
    if (!snagLocationId) return [];
    return unitProgress[snagLocationId]?.layers || [
      { level: 1, label: 'L1 — open', enabled: true, done: false },
      { level: 2, label: 'L2 locked (finish L1)', enabled: false, done: false },
      { level: 3, label: 'L3 locked (finish L2)', enabled: false, done: false, optional: true },
      { level: 4, label: 'Customer locked', enabled: false, done: false },
    ];
  }, [snagLocationId, unitProgress]);

  useEffect(() => {
    const firstEnabled = selectedUnitLayers.find((l) => l.enabled);
    if (firstEnabled) setSnagUnitLevel(firstEnabled.level);
  }, [snagLocationId, selectedUnitLayers]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filterStage !== 'all' && item.status !== filterStage) return false;
      if (filterLevel !== 'all' && String(item.unitLevel || 1) !== filterLevel) return false;
      if (filterUnit !== 'all' && item.location?.id !== filterUnit) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.denager?.name || '').toLowerCase().includes(q) ||
        (item.createdBy?.name || '').toLowerCase().includes(q) ||
        (item.location?.name || '').toLowerCase().includes(q) ||
        (item.vendorName || '').toLowerCase().includes(q)
      );
    });
  }, [items, search, filterStage, filterLevel, filterUnit]);

  const resetCreateForm = () => {
    setSnagTitle('');
    setSnagDesc('');
    setSnagVendor('');
    setSnagDenagerId('');
    setSnagApproverId('');
    setPhotoPath('');
    setPhotoPreview('');
    setSnagLocationId('');
    setSnagUnitLevel(1);
  };

  const deleteSnag = async (id: string, title: string) => {
    if (!window.confirm(`Delete snag “${title}”?`)) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`/snag/items/${id}`);
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to delete snag');
    } finally {
      setBusy(false);
    }
  };

  const addLocation = async (e: FormEvent) => {
    e.preventDefault();
    if (!locName.trim()) return;
    setBusy(true);
    try {
      await api.post(`/snag/projects/${projectId}/locations`, {
        name: locName.trim(),
        type: locType,
        parentId: locParentId || undefined,
      });
      setLocName('');
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to add location');
    } finally {
      setBusy(false);
    }
  };

  const saveMember = async (
    userId: string,
    flags: Partial<Pick<Member, 'enrolled' | 'isSnagger' | 'isDenager' | 'isCustomer' | 'isLevel2'>>,
  ) => {
    setBusy(true);
    try {
      const existing = members.find((m) => m.userId === userId);
      await api.put(`/snag/projects/${projectId}/members`, {
        members: [
          {
            userId,
            enrolled: flags.enrolled ?? existing?.enrolled ?? true,
            isSnagger: flags.isSnagger ?? existing?.isSnagger ?? false,
            isDenager: flags.isDenager ?? existing?.isDenager ?? false,
            isCustomer: flags.isCustomer ?? existing?.isCustomer ?? false,
            isLevel2: flags.isLevel2 ?? existing?.isLevel2 ?? false,
          },
        ],
      });
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to update member');
    } finally {
      setBusy(false);
    }
  };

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

  const createSnag = async (e: FormEvent) => {
    e.preventDefault();
    if (!snagTitle.trim() || !snagLocationId || !photoPath) {
      setError('Title, unit, and photo are required');
      return;
    }
    if (snagUnitLevel !== 4 && !snagDenagerId) {
      setError('Assign a denager for L1–L3');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.post(`/snag/projects/${projectId}/items`, {
        title: snagTitle.trim(),
        description: snagDesc.trim() || undefined,
        category: snagCategory,
        locationId: snagLocationId,
        unitLevel: snagUnitLevel,
        denagerId: snagUnitLevel === 4 ? undefined : snagDenagerId,
        approverId: snagApproverId || undefined,
        vendorName: snagVendor.trim() || undefined,
        photoUrl: photoPath,
      });
      resetCreateForm();
      setShowCreate(false);
      setTab('snags');
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to create snag');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-ink-caption">Loading…</div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-surface">
      <div className="shrink-0 border-b border-border-subtle bg-surface-raised px-4 py-3 sm:px-6">
        <Link to="/snag" className="text-xs font-medium text-primary hover:underline">
          ← All snag projects
        </Link>
        <h1 className="mt-1 text-lg font-semibold text-ink-primary">{projectName}</h1>
        <div className="mt-3 flex gap-1">
          {(['snags', 'units', 'people'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium capitalize ${
                tab === t ? 'bg-primary text-white' : 'text-ink-secondary hover:bg-surface'
              }`}
            >
              {t === 'people' ? 'Snag / Denag' : t}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-4 py-4 sm:px-6">
        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        {tab === 'snags' && (
          <div className="space-y-4">
            {/* Toolbar — task-like */}
            <div className="flex flex-wrap items-center gap-2">
              <input
                className="min-w-[10rem] flex-1 rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm"
                placeholder="Search snags…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                className="rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm"
                value={filterStage}
                onChange={(e) => setFilterStage(e.target.value)}
              >
                <option value="all">All stages</option>
                <option value="awaiting_denage">Under denage</option>
                <option value="awaiting_verify">Waiting approval</option>
                <option value="clarification">Clarify</option>
                <option value="verified">Verified</option>
                <option value="awaiting_customer">Customer visit</option>
                <option value="awaiting_creator_final">Creator final</option>
                <option value="closed">Closed</option>
              </select>
              <select
                className="rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm"
                value={filterLevel}
                onChange={(e) => setFilterLevel(e.target.value)}
              >
                <option value="all">All levels</option>
                <option value="1">L1</option>
                <option value="2">L2</option>
                <option value="3">L3</option>
                <option value="4">Customer</option>
              </select>
              <select
                className="rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm"
                value={filterUnit}
                onChange={(e) => setFilterUnit(e.target.value)}
              >
                <option value="all">All units</option>
                {unitLike.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  resetCreateForm();
                  setShowCreate(true);
                }}
                className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white"
              >
                + Create snag
              </button>
              <span className="text-xs text-ink-caption">
                {filteredItems.length}/{items.length}
              </span>
            </div>

            {/* Create panel — opens on button */}
            {showCreate && (
              <form
                onSubmit={createSnag}
                className="rounded-xl border border-border-subtle bg-surface-raised p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-ink-primary">Create snag</h2>
                    <p className="mt-0.5 text-xs text-ink-caption">
                      Pick unit + level (L1→L2→L3 optional→Customer). Photo required.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="text-sm text-ink-caption hover:text-ink-primary"
                    onClick={() => {
                      setShowCreate(false);
                      resetCreateForm();
                    }}
                  >
                    Close
                  </button>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input
                    className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                    placeholder="Title"
                    value={snagTitle}
                    onChange={(e) => setSnagTitle(e.target.value)}
                    required
                  />
                  <select
                    className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                    value={snagLocationId}
                    onChange={(e) => setSnagLocationId(e.target.value)}
                    required
                  >
                    <option value="">Unit / location…</option>
                    {unitLike.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.type}: {l.name}
                      </option>
                    ))}
                  </select>
                  <select
                    className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm sm:col-span-2"
                    value={snagUnitLevel}
                    onChange={(e) => setSnagUnitLevel(Number(e.target.value))}
                    disabled={!snagLocationId}
                    required
                  >
                    {!snagLocationId && <option value={1}>Pick a unit first…</option>}
                    {selectedUnitLayers.map((layer) => (
                      <option key={layer.level} value={layer.level} disabled={!layer.enabled}>
                        {layer.label}
                      </option>
                    ))}
                  </select>
                  <select
                    className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                    value={snagCategory}
                    onChange={(e) => setSnagCategory(e.target.value)}
                  >
                    <option value="civil">Civil</option>
                    <option value="electrical">Electrical</option>
                    <option value="plumbing">Plumbing</option>
                    <option value="finishing">Finishing</option>
                    <option value="other">Other</option>
                  </select>
                  <input
                    className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                    placeholder="Vendor name (optional)"
                    value={snagVendor}
                    onChange={(e) => setSnagVendor(e.target.value)}
                  />
                  {snagUnitLevel !== 4 && (
                    <select
                      className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                      value={snagDenagerId}
                      onChange={(e) => setSnagDenagerId(e.target.value)}
                      required
                    >
                      <option value="">Assign denager…</option>
                      {denagers.map((m) => (
                        <option key={m.userId} value={m.userId}>
                          {m.user.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <select
                    className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                    value={snagApproverId}
                    onChange={(e) => setSnagApproverId(e.target.value)}
                  >
                    <option value="">Approver (default: you)</option>
                    {enrolledPeople.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.user.name}
                      </option>
                    ))}
                  </select>
                  <input
                    className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm sm:col-span-2"
                    placeholder="Description (optional)"
                    value={snagDesc}
                    onChange={(e) => setSnagDesc(e.target.value)}
                  />
                </div>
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
                  className="mt-3 flex w-full items-center justify-center rounded-xl border-2 border-dashed border-border-subtle bg-surface px-4 py-6 text-sm font-medium text-ink-primary"
                >
                  {photoPreview ? (
                    <img src={photoPreview} alt="Snag" className="max-h-36 rounded-lg object-contain" />
                  ) : (
                    'Tap to take / choose photo (required)'
                  )}
                </button>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={
                      busy ||
                      unitLike.length === 0 ||
                      !photoPath ||
                      (snagUnitLevel !== 4 && denagers.length === 0)
                    }
                    className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                  >
                    Create {levelLabel(snagUnitLevel)} snag
                  </button>
                  <button
                    type="button"
                    className="rounded-lg border border-border-subtle px-3 py-2 text-sm"
                    onClick={() => {
                      setShowCreate(false);
                      resetCreateForm();
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* List table — task layout */}
            <div className="overflow-x-auto rounded-xl border border-border-subtle bg-surface-raised">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-border-subtle text-xs uppercase tracking-wide text-ink-caption">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Snag</th>
                    <th className="px-3 py-2.5 font-medium">Level</th>
                    <th className="px-3 py-2.5 font-medium">Stage</th>
                    <th className="px-3 py-2.5 font-medium">Assigned</th>
                    <th className="px-3 py-2.5 font-medium">Waiting on</th>
                    <th className="px-3 py-2.5 font-medium">Unit</th>
                    <th className="px-3 py-2.5 font-medium w-16" />
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-10 text-center text-ink-secondary">
                        {items.length === 0
                          ? 'No snags yet. Use Create snag.'
                          : 'No snags match filters.'}
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => (
                      <tr
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => navigate(`/snag/items/${item.id}`)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            navigate(`/snag/items/${item.id}`);
                          }
                        }}
                        className="cursor-pointer border-b border-border-subtle/70 hover:bg-surface/80"
                      >
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-ink-primary">{item.title}</div>
                          <div className="text-xs text-ink-caption">
                            by {item.createdBy?.name || '—'}
                            {item.vendorName ? ` · ${item.vendorName}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {levelLabel(item.unitLevel)}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              STATUS_CHIP[item.status] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {STATUS_LABEL[item.status] || item.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-ink-secondary">
                          {item.denager?.name || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-ink-secondary">{waitingOnLabel(item)}</td>
                        <td className="px-3 py-2.5 text-ink-secondary">
                          {item.location ? `${item.location.type}: ${item.location.name}` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {(isAdmin ||
                            item.createdById === user?.id ||
                            item.createdBy?.id === user?.id) && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={(e) => {
                                e.stopPropagation();
                                void deleteSnag(item.id, item.title);
                              }}
                              className="text-xs font-medium text-rose-600 hover:underline disabled:opacity-50"
                            >
                              Delete
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'units' && (
          <div className="space-y-6">
            {isAdmin && (
              <form onSubmit={addLocation} className="rounded-xl border border-border-subtle bg-surface-raised p-4">
                <h2 className="text-sm font-semibold text-ink-primary">Add location</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  <input
                    className="min-w-[10rem] flex-1 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                    placeholder="Name (e.g. Unit 302)"
                    value={locName}
                    onChange={(e) => setLocName(e.target.value)}
                    required
                  />
                  <select
                    className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                    value={locType}
                    onChange={(e) => setLocType(e.target.value)}
                  >
                    <option value="building">Building</option>
                    <option value="floor">Floor</option>
                    <option value="lobby">Lobby</option>
                    <option value="unit">Unit</option>
                    <option value="area">Area</option>
                  </select>
                  <select
                    className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                    value={locParentId}
                    onChange={(e) => setLocParentId(e.target.value)}
                  >
                    <option value="">No parent</option>
                    {parentOptions.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.type}: {l.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white"
                  >
                    Add
                  </button>
                </div>
              </form>
            )}
            <ul className="space-y-1">
              {locations.map((l) => {
                const prog = unitProgress[l.id];
                return (
                  <li
                    key={l.id}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-border-subtle px-3 py-2 text-sm"
                  >
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {l.type}
                    </span>
                    <span className="font-medium text-ink-primary">{l.name}</span>
                    {prog?.layers && (
                      <span className="ml-auto flex flex-wrap gap-1 text-[10px]">
                        {prog.layers.map((layer) => (
                          <span
                            key={layer.level}
                            className={`rounded px-1.5 py-0.5 ${
                              layer.done
                                ? 'bg-emerald-100 text-emerald-800'
                                : layer.enabled
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {layer.done
                              ? `L${layer.level}✓`
                              : layer.enabled
                                ? `L${layer.level} ready`
                                : `L${layer.level}`}
                          </span>
                        ))}
                      </span>
                    )}
                  </li>
                );
              })}
              {locations.length === 0 && (
                <p className="text-sm text-ink-secondary">No locations yet.</p>
              )}
            </ul>
          </div>
        )}

        {tab === 'people' && (
          <div className="space-y-6">
            {isAdmin && (
              <div className="rounded-xl border border-border-subtle bg-surface-raised p-4">
                <h2 className="text-sm font-semibold text-ink-primary">Enroll user</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  <select
                    className="min-w-[12rem] flex-1 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                    value={addUserId}
                    onChange={(e) => setAddUserId(e.target.value)}
                  >
                    <option value="">Select user…</option>
                    {orgUsers
                      .filter((u) => !members.some((m) => m.userId === u.id))
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.email})
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!addUserId || busy}
                    onClick={() => {
                      void saveMember(addUserId, {
                        enrolled: true,
                        isSnagger: true,
                      }).then(() => setAddUserId(''));
                    }}
                    className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                  >
                    Enroll as Snag
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-border-subtle">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border-subtle bg-surface-raised text-xs uppercase text-ink-caption">
                  <tr>
                    <th className="px-3 py-2">User</th>
                    <th className="px-3 py-2">Enrolled</th>
                    <th className="px-3 py-2">Snag</th>
                    <th className="px-3 py-2">Denag</th>
                    <th className="px-3 py-2">Customer</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id} className="border-b border-border-subtle/60">
                      <td className="px-3 py-2">
                        <div className="font-medium text-ink-primary">{m.user.name}</div>
                        <div className="text-xs text-ink-caption">{m.user.email}</div>
                      </td>
                      {(['enrolled', 'isSnagger', 'isDenager', 'isCustomer'] as const).map((key) => (
                        <td key={key} className="px-3 py-2">
                          <input
                            type="checkbox"
                            disabled={!isAdmin || busy}
                            checked={!!m[key]}
                            onChange={(e) =>
                              void saveMember(m.userId, { [key]: e.target.checked })
                            }
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {members.length === 0 && (
                <p className="px-3 py-6 text-center text-sm text-ink-secondary">No members yet.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SnagProjectDetailPage;
