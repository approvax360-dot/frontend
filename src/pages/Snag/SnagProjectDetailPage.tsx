import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import PcsProjectNav from '../../pcs/components/PcsProjectNav';

type Person = { id: string; name: string; email: string };

type Member = {
  id: string;
  userId: string;
  enrolled: boolean;
  isSnagger: boolean;
  isDenager: boolean;
  isCustomer: boolean;
  user: Person;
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
  unitLevel?: number;
  category: string;
  vendorName?: string | null;
  createdById?: string;
  locationId?: string;
  location?: { id: string; name: string; type: string };
  createdBy?: { id?: string; name: string };
  denager?: { name: string } | null;
  approver?: { name: string } | null;
};

type UnitBoardRow = {
  id: string;
  name: string;
  type: string;
  parentId?: string | null;
  parentName?: string | null;
  parentType?: string | null;
  statusColor: 'green' | 'blue' | 'red' | 'slate';
  openCount: number;
  totalCount: number;
};

type PoolBucket = {
  snaggers: Person[];
  denagers: Person[];
  approvers: Person[];
  approversCivil?: Person[];
  approversMep?: Person[];
};

type SnagDashboard = {
  total: number;
  civil: number;
  mep: number;
  yetToStart: number;
  underProgress: number;
  done: number;
  rejected: number;
};

type UnitLayer = { level: number; label: string; enabled: boolean; done: boolean };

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
  clarification: 'bg-orange-100 text-orange-900',
  awaiting_verify: 'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200',
  verified: 'bg-sky-100 text-sky-900',
  awaiting_customer: 'bg-indigo-100 text-indigo-900',
  awaiting_creator_final: 'bg-blue-100 text-blue-900',
  closed: 'bg-emerald-100 text-emerald-900',
  rejected: 'bg-rose-100 text-rose-900',
};

const UNIT_COLOR: Record<string, string> = {
  red: 'border-rose-300 bg-rose-50 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50',
  green: 'border-emerald-300 bg-emerald-50 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40',
  blue: 'border-sky-300 bg-sky-50 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/40',
  slate: 'border-border-subtle bg-surface-raised hover:bg-surface',
};

const UNIT_DOT: Record<string, string> = {
  red: 'bg-rose-500',
  green: 'bg-emerald-500',
  blue: 'bg-sky-500',
  slate: 'bg-slate-400',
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

function snagTrade(category?: string) {
  return ['mep', 'electrical', 'plumbing', 'mechanical'].includes(String(category || '').toLowerCase()) ? 'mep' : 'civil';
}

function tradeLabel(category?: string) {
  return snagTrade(category) === 'mep' ? 'MEP' : 'Civil';
}

function levelLabel(level?: number, names?: Record<string, string>) {
  const custom = names?.[String(level || 1)];
  if (custom) return custom;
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

const LEVELS = [1, 2, 3, 4] as const;
const ROLES = [
  { key: 'snagger' as const, label: 'Snag' },
  { key: 'denager' as const, label: 'Denag' },
  { key: 'approverCivil' as const, label: 'Civil approver' },
  { key: 'approverMep' as const, label: 'MEP approver' },
];

function userInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function UserAvatar({ name, size = 'sm' }: { name: string; size?: 'sm' | 'md' }) {
  const dim = size === 'md' ? 'h-7 w-7 text-[10px]' : 'h-5 w-5 text-[9px]';
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-slate-200 font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-100 ${dim}`}
      aria-hidden
    >
      {userInitials(name)}
    </span>
  );
}

/** Search + capsule chips with user icon (single or many). */
function PeopleSearchSelect({
  people,
  selectedIds,
  disabled,
  onToggle,
  placeholder = 'Search name or email…',
}: {
  people: Person[];
  selectedIds: string[];
  disabled?: boolean;
  onToggle: (userId: string) => void;
  placeholder?: string;
}) {
  const [q, setQ] = useState('');
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [] as Person[];
    return people
      .filter(
        (p) =>
          p.name.toLowerCase().includes(s) || (p.email || '').toLowerCase().includes(s),
      )
      .slice(0, 12);
  }, [people, q]);

  const selected = people.filter((p) => selectedIds.includes(p.id));

  return (
    <div className="space-y-2">
      <div className="flex min-h-[2rem] flex-wrap gap-1.5">
        {selected.length === 0 ? (
          <span className="text-xs text-ink-caption">None yet — search to add</span>
        ) : (
          selected.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={disabled}
              onClick={() => onToggle(p.id)}
              title={`Remove ${p.name}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-2 py-1 text-xs font-medium text-ink-primary shadow-sm transition hover:border-rose-300 hover:bg-rose-50 dark:hover:border-rose-700 dark:hover:bg-rose-950/40"
            >
              <UserAvatar name={p.name} />
              <span className="max-w-[7rem] truncate">{p.name}</span>
              <span className="text-ink-caption" aria-hidden>
                ×
              </span>
            </button>
          ))
        )}
      </div>
      <input
        className="w-full rounded-full border border-border-subtle bg-surface px-3 py-1.5 text-sm outline-none focus:border-primary"
        placeholder={placeholder}
        value={q}
        disabled={disabled}
        onChange={(e) => setQ(e.target.value)}
      />
      {q.trim() && (
        <ul className="max-h-40 overflow-auto rounded-xl border border-border-subtle bg-surface-raised shadow-sm">
          {filtered.length === 0 ? (
            <li className="px-3 py-2.5 text-xs text-ink-caption">No matches</li>
          ) : (
            filtered.map((p) => {
              const on = selectedIds.includes(p.id);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onToggle(p.id);
                      setQ('');
                    }}
                    className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-surface ${
                      on ? 'bg-primary/5' : ''
                    }`}
                  >
                    <UserAvatar name={p.name} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-ink-primary">{p.name}</span>
                      <span className="block truncate text-xs text-ink-caption">{p.email}</span>
                    </span>
                    <span className="text-xs text-ink-caption">{on ? 'Added' : 'Add'}</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}

const SnagProjectDetailPage = () => {
  const { projectId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedUnitId = searchParams.get('unit') || '';
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || !!user?.isSuperAdmin;

  const [projectName, setProjectName] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [items, setItems] = useState<SnagItem[]>([]);
  const [unitBoard, setUnitBoard] = useState<UnitBoardRow[]>([]);
  const [unitProgress, setUnitProgress] = useState<Record<string, { layers: UnitLayer[] }>>({});
  const [poolsByLevel, setPoolsByLevel] = useState<Record<number, PoolBucket>>({});
  const [levelNames, setLevelNames] = useState<Record<string, string>>({
    '1': 'Level 1',
    '2': 'Level 2',
    '3': 'Level 3',
    '4': 'Customer',
  });
  const [levelNameDraft, setLevelNameDraft] = useState<Record<string, string>>({});
  const [dashboard, setDashboard] = useState<SnagDashboard>({
    total: 0, civil: 0, mep: 0, yetToStart: 0, underProgress: 0, done: 0, rejected: 0,
  });
  const [orgUsers, setOrgUsers] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'units' | 'people' | 'setup'>('units');
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStage, setFilterStage] = useState('all');
  const [filterLevel, setFilterLevel] = useState('all');
  const [filterTrade, setFilterTrade] = useState('all');
  const [busy, setBusy] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const importRef = useRef<HTMLInputElement>(null);
  const [openPeopleLevel, setOpenPeopleLevel] = useState<number | null>(null);

  // create form
  const [snagTitle, setSnagTitle] = useState('');
  const [snagDesc, setSnagDesc] = useState('');
  const [snagCategory, setSnagCategory] = useState('civil');
  const [snagUnitLevel, setSnagUnitLevel] = useState(1);
  const [snagDenagerId, setSnagDenagerId] = useState('');
  const [snagApproverId, setSnagApproverId] = useState('');
  const [snagVendor, setSnagVendor] = useState('');
  const [photoPath, setPhotoPath] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const cameraRef = useRef<HTMLInputElement>(null);

  // setup locations
  const [locName, setLocName] = useState('');
  const [locType, setLocType] = useState('unit');
  const [locParentId, setLocParentId] = useState('');

  // people pool editor draft: level -> role -> userIds
  type PoolDraft = Record<number, Record<string, string[]>>;
  const emptyPoolDraft = (): PoolDraft => ({
    1: { snagger: [], denager: [], approverCivil: [], approverMep: [] },
    2: { snagger: [], denager: [], approverCivil: [], approverMep: [] },
    3: { snagger: [], denager: [], approverCivil: [], approverMep: [] },
    4: { snagger: [], denager: [], approverCivil: [], approverMep: [] },
  });
  const [poolDraft, setPoolDraft] = useState<PoolDraft>(emptyPoolDraft);
  const [poolSnapshot, setPoolSnapshot] = useState<PoolDraft | null>(null);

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
      setUnitBoard(data.unitBoard || []);
      setUnitProgress(data.unitProgress || {});
      setPoolsByLevel(data.poolsByLevel || {});
      setLevelNames(data.levelNames || { '1': 'Level 1', '2': 'Level 2', '3': 'Level 3', '4': 'Customer' });
      setLevelNameDraft(data.levelNames || {});
      setDashboard(data.dashboard || {
        total: (data.items || []).length,
        civil: (data.items || []).filter((item: SnagItem) => snagTrade(item.category) === 'civil').length,
        mep: (data.items || []).filter((item: SnagItem) => snagTrade(item.category) === 'mep').length,
        yetToStart: 0,
        underProgress: 0,
        done: 0,
        rejected: 0,
      });

      const draft = emptyPoolDraft();
      for (const row of data.levelPools || []) {
        const lvl = Number(row.unitLevel);
        if (!draft[lvl]) draft[lvl] = { snagger: [], denager: [], approverCivil: [], approverMep: [] };
        const roleKey =
          row.role === 'approver_civil' || row.role === 'approver' ? 'approverCivil'
            : row.role === 'approver_mep' ? 'approverMep'
              : row.role;
        if (draft[lvl][roleKey] && !draft[lvl][roleKey].includes(row.userId)) {
          draft[lvl][roleKey].push(row.userId);
        }
        if (row.role === 'approver' && !draft[lvl].approverMep.includes(row.userId)) {
          draft[lvl].approverMep.push(row.userId);
        }
      }
      setPoolDraft(draft);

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

  const selectedUnit = useMemo(
    () => unitBoard.find((u) => u.id === selectedUnitId) || locations.find((l) => l.id === selectedUnitId),
    [unitBoard, locations, selectedUnitId],
  );

  const selectedUnitLayers = useMemo(() => {
    if (!selectedUnitId) return [];
    return (
      unitProgress[selectedUnitId]?.layers || [
        { level: 1, label: 'L1 — open', enabled: true, done: false },
        { level: 2, label: 'L2 locked', enabled: false, done: false },
        { level: 3, label: 'L3 locked', enabled: false, done: false },
        { level: 4, label: 'Customer locked', enabled: false, done: false },
      ]
    );
  }, [selectedUnitId, unitProgress]);

  // Only from level pool — no fallback list
  const poolForLevel = poolsByLevel[snagUnitLevel] || { snaggers: [], denagers: [], approvers: [], approversCivil: [], approversMep: [] };
  const denagerOptions = poolForLevel.denagers || [];
  const approverOptions = snagTrade(snagCategory) === 'mep'
    ? (poolForLevel.approversMep?.length ? poolForLevel.approversMep : poolForLevel.approvers || [])
    : (poolForLevel.approversCivil?.length ? poolForLevel.approversCivil : poolForLevel.approvers || []);
  const needsDenager = snagUnitLevel !== 4;
  // Denager required for L1–L3 from level pool; approver optional (creator if none)
  const canCreatePeople = !needsDenager || denagerOptions.length > 0;

  // Auto-assign from pool when 1 person; clear when 0; keep selection when many
  useEffect(() => {
    if (!showCreate) return;
    if (needsDenager) {
      if (denagerOptions.length === 1) setSnagDenagerId(denagerOptions[0].id);
      else if (denagerOptions.length === 0) setSnagDenagerId('');
      else if (!denagerOptions.some((d) => d.id === snagDenagerId)) setSnagDenagerId('');
    } else {
      setSnagDenagerId('');
    }
    if (approverOptions.length === 1) setSnagApproverId(approverOptions[0].id);
    else if (approverOptions.length === 0) setSnagApproverId('');
    else if (!approverOptions.some((a) => a.id === snagApproverId)) setSnagApproverId('');
  }, [showCreate, snagUnitLevel, snagCategory, poolsByLevel]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const first = selectedUnitLayers.find((l) => l.enabled);
    if (first) setSnagUnitLevel(first.level);
  }, [selectedUnitId, selectedUnitLayers]);

  const floorGroups = useMemo(() => {
    const groups = new Map<string, { key: string; label: string; units: UnitBoardRow[] }>();
    for (const u of unitBoard) {
      const key = u.parentId || '_root';
      const label =
        u.parentName && u.parentType
          ? `${u.parentType}: ${u.parentName}`
          : u.parentName || 'Units';
      if (!groups.has(key)) groups.set(key, { key, label, units: [] });
      groups.get(key)!.units.push(u);
    }
    return Array.from(groups.values());
  }, [unitBoard]);

  const unitItems = useMemo(() => {
    if (!selectedUnitId) return [];
    return items.filter((i) => i.locationId === selectedUnitId || i.location?.id === selectedUnitId);
  }, [items, selectedUnitId]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unitItems.filter((item) => {
      if (filterStage !== 'all' && item.status !== filterStage) return false;
      if (filterLevel !== 'all' && String(item.unitLevel || 1) !== filterLevel) return false;
      if (filterTrade !== 'all' && snagTrade(item.category) !== filterTrade) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.denager?.name || '').toLowerCase().includes(q) ||
        (item.createdBy?.name || '').toLowerCase().includes(q)
      );
    });
  }, [unitItems, search, filterStage, filterLevel, filterTrade]);

  const parentOptions = useMemo(
    () => locations.filter((l) => l.type !== 'area' && l.type !== 'unit'),
    [locations],
  );

  const openUnit = (id: string) => {
    setSearchParams({ unit: id });
    setShowCreate(false);
    setTab('units');
  };

  const backToUnits = () => {
    setSearchParams({});
    setShowCreate(false);
  };

  const resetCreateForm = () => {
    setSnagTitle('');
    setSnagDesc('');
    setSnagVendor('');
    setPhotoPath('');
    setPhotoPreview('');
    setSnagDenagerId(denagerOptions.length === 1 ? denagerOptions[0].id : '');
    setSnagApproverId(approverOptions.length === 1 ? approverOptions[0].id : '');
  };

  const onPickPhoto = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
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
    if (!selectedUnitId || !snagTitle.trim() || !photoPath) {
      setError('Title and photo are required');
      return;
    }
    if (needsDenager && denagerOptions.length === 0) {
      setError(`Add Denag people for ${levelLabel(snagUnitLevel, levelNames)} in Level people first`);
      return;
    }
    if (needsDenager && !snagDenagerId) {
      setError('Select a denager from the level pool');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.post(`/snag/projects/${projectId}/items`, {
        title: snagTitle.trim(),
        description: snagDesc.trim() || undefined,
        category: snagCategory,
        locationId: selectedUnitId,
        unitLevel: snagUnitLevel,
        denagerId: snagUnitLevel === 4 ? undefined : snagDenagerId,
        approverId: snagApproverId || undefined,
        vendorName: snagVendor.trim() || undefined,
        photoUrl: photoPath,
      });
      resetCreateForm();
      setShowCreate(false);
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to create snag');
    } finally {
      setBusy(false);
    }
  };

  const deleteSnag = async (id: string, title: string) => {
    if (!window.confirm(`Delete snag “${title}”?`)) return;
    setBusy(true);
    try {
      await api.delete(`/snag/items/${id}`);
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to delete');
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

  const togglePoolUser = (level: number, role: string, userId: string) => {
    setPoolDraft((prev) => {
      const cur = prev[level]?.[role] || [];
      const next = cur.includes(userId) ? cur.filter((id) => id !== userId) : [...cur, userId];
      return {
        ...prev,
        [level]: { ...prev[level], [role]: next },
      };
    });
  };

  const clonePoolDraft = (d: PoolDraft): PoolDraft =>
    JSON.parse(JSON.stringify(d)) as PoolDraft;

  const openLevelPanel = (lvl: number) => {
    if (openPeopleLevel === lvl) {
      // collapse without save → restore
      if (poolSnapshot) setPoolDraft(clonePoolDraft(poolSnapshot));
      setPoolSnapshot(null);
      setOpenPeopleLevel(null);
      return;
    }
    // switching levels: discard unsaved edits on previous open panel
    const base = poolSnapshot ? clonePoolDraft(poolSnapshot) : clonePoolDraft(poolDraft);
    if (poolSnapshot) setPoolDraft(base);
    setPoolSnapshot(base);
    setOpenPeopleLevel(lvl);
  };

  const cancelLevelPanel = () => {
    if (poolSnapshot) setPoolDraft(clonePoolDraft(poolSnapshot));
    setPoolSnapshot(null);
    setOpenPeopleLevel(null);
  };

  const savePools = async () => {
    setBusy(true);
    setError('');
    try {
      const pools: { unitLevel: number; role: string; userId: string }[] = [];
      for (const lvl of LEVELS) {
        for (const userId of poolDraft[lvl]?.snagger || []) pools.push({ unitLevel: lvl, role: 'snagger', userId });
        for (const userId of poolDraft[lvl]?.denager || []) pools.push({ unitLevel: lvl, role: 'denager', userId });
        for (const userId of poolDraft[lvl]?.approverCivil || []) pools.push({ unitLevel: lvl, role: 'approver_civil', userId });
        for (const userId of poolDraft[lvl]?.approverMep || []) pools.push({ unitLevel: lvl, role: 'approver_mep', userId });
      }
      await api.put(`/snag/projects/${projectId}/level-pools`, { pools });
      await load();
      setPoolSnapshot(null);
      setOpenPeopleLevel(null);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to save people');
    } finally {
      setBusy(false);
    }
  };

  const countLevelPeople = (lvl: number) => {
    const d = poolDraft[lvl];
    if (!d) return 0;
    return (d.snagger?.length || 0) + (d.denager?.length || 0) + (d.approverCivil?.length || 0) + (d.approverMep?.length || 0);
  };

  const saveLevelNames = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.put(`/snag/projects/${projectId}/level-names`, { levelNames: levelNameDraft });
      setLevelNames(data.levelNames || levelNameDraft);
      setLevelNameDraft(data.levelNames || levelNameDraft);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to rename levels');
    } finally {
      setBusy(false);
    }
  };

  const downloadTemplate = async () => {
    try {
      const res = await api.get(`/snag/projects/${projectId}/locations/import/template`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'snag_units_import_template.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to download template');
    }
  };

  const importLocations = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    setImportMsg('');
    setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      const { data } = await api.post(`/snag/projects/${projectId}/locations/import`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportMsg(
        `Imported: ${data.created} created, ${data.skipped} skipped` +
          (data.errorCount ? `, ${data.errorCount} row errors` : ''),
      );
      if (data.errors?.length) {
        setError(data.errors.slice(0, 5).join(' · '));
      }
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Import failed');
    } finally {
      setBusy(false);
      if (importRef.current) importRef.current.value = '';
    }
  };

  const peopleSource = isAdmin ? orgUsers : members.map((m) => m.user);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-ink-caption">Loading…</div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-surface">
      <PcsProjectNav projectName={projectName} />
      <div className="shrink-0 border-b border-border-subtle bg-surface-raised px-4 py-3 sm:px-6">
        {selectedUnitId ? (
          <button
            type="button"
            onClick={backToUnits}
            className="text-xs font-medium text-primary hover:underline"
          >
            ← All units
          </button>
        ) : (
          <Link to="/pcs" className="text-xs font-medium text-primary hover:underline">
            ← Project Control
          </Link>
        )}
        <h1 className="mt-1 text-lg font-semibold text-ink-primary">
          {selectedUnitId
            ? `${(selectedUnit as any)?.name || 'Unit'} · ${projectName}`
            : projectName}
        </h1>
        {!selectedUnitId && (
          <div className="mt-3 flex gap-1">
            {(['units', 'people', 'setup'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium capitalize ${
                  tab === t ? 'bg-primary text-white' : 'text-ink-secondary hover:bg-surface'
                }`}
              >
                {t === 'people' ? 'Level people' : t === 'setup' ? 'Add units' : 'Units'}
              </button>
            ))}
          </div>
        )}
        {selectedUnitId && (
          <p className="mt-1 text-xs text-ink-caption">
            Red = needs denage · Blue = in progress / approval · Green = done
          </p>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-4 py-4 sm:px-6">
        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* —— Unit board —— */}
        {!selectedUnitId && tab === 'units' && (
          <div className="space-y-6">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
              {[
                { label: 'Current snags', value: dashboard.total },
                { label: 'Civil', value: dashboard.civil },
                { label: 'MEP', value: dashboard.mep },
                { label: 'Yet to start', value: dashboard.yetToStart },
                { label: 'Under progress', value: dashboard.underProgress },
                { label: 'Done', value: dashboard.done },
                { label: 'Rejected', value: dashboard.rejected },
              ].map((card) => (
                <div key={card.label} className="rounded-xl border border-border-subtle bg-surface-raised px-3 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-caption">{card.label}</p>
                  <p className="mt-1 text-2xl font-semibold text-ink-primary">{card.value}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-ink-caption">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Needs denage
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-500" /> In progress
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Done
              </span>
            </div>

            {floorGroups.length === 0 ? (
              <p className="text-sm text-ink-secondary">
                No units yet. Add floors/units under <strong>Add units</strong>.
              </p>
            ) : (
              floorGroups.map((group) => (
                <section key={group.key}>
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-caption">
                    {group.label}
                  </h2>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                    {group.units.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => openUnit(u.id)}
                        className={`rounded-xl border px-3 py-3 text-left transition ${
                          UNIT_COLOR[u.statusColor] || UNIT_COLOR.slate
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <span className="font-medium text-ink-primary">{u.name}</span>
                          <span
                            className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                              UNIT_DOT[u.statusColor] || UNIT_DOT.slate
                            }`}
                          />
                        </div>
                        <div className="mt-1 text-[11px] text-ink-caption">
                          {u.openCount} open · {u.totalCount} total
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
        )}

        {/* —— Unit snag list (current table) —— */}
        {selectedUnitId && (
          <div className="space-y-4">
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
                <option value="awaiting_customer">Customer</option>
                <option value="closed">Closed</option>
              </select>
              <select
                className="rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm"
                value={filterLevel}
                onChange={(e) => setFilterLevel(e.target.value)}
              >
                <option value="all">All levels</option>
                <option value="1">{levelLabel(1, levelNames)}</option>
                <option value="2">{levelLabel(2, levelNames)}</option>
                <option value="3">{levelLabel(3, levelNames)}</option>
                <option value="4">{levelLabel(4, levelNames)}</option>
              </select>
              <select
                className="rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm"
                value={filterTrade}
                onChange={(e) => setFilterTrade(e.target.value)}
              >
                <option value="all">Civil and MEP</option>
                <option value="civil">Civil</option>
                <option value="mep">MEP</option>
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
            </div>

            {showCreate && (
              <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
                <button
                  type="button"
                  aria-label="Close create snag"
                  className="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px]"
                  onClick={() => {
                    resetCreateForm();
                    setShowCreate(false);
                  }}
                />
                <form
                  onSubmit={createSnag}
                  className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-border-subtle bg-surface-raised shadow-2xl sm:rounded-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex shrink-0 items-start justify-between gap-2 border-b border-border-subtle px-4 py-3">
                    <div>
                      <h2 className="text-sm font-semibold text-ink-primary">Create snag</h2>
                      <p className="text-xs text-ink-caption">
                        Unit: <strong>{(selectedUnit as any)?.name}</strong> · people auto from{' '}
                        {levelLabel(snagUnitLevel, levelNames)} pool
                      </p>
                    </div>
                    <button
                      type="button"
                      className="rounded-lg px-2 py-1 text-sm text-ink-caption hover:bg-surface"
                      onClick={() => {
                        resetCreateForm();
                        setShowCreate(false);
                      }}
                    >
                      Close
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto px-4 py-3">
                    {!canCreatePeople && (
                      <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
                        No Denag people for {levelLabel(snagUnitLevel, levelNames)}. Go to{' '}
                        <strong>Level people</strong>, add at least one, then create.
                      </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm sm:col-span-2"
                        placeholder="Title"
                        value={snagTitle}
                        onChange={(e) => setSnagTitle(e.target.value)}
                        required
                        disabled={!canCreatePeople && needsDenager}
                      />
                      <select
                        className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm sm:col-span-2"
                        value={snagUnitLevel}
                        onChange={(e) => setSnagUnitLevel(Number(e.target.value))}
                      >
                        {selectedUnitLayers.map((layer) => (
                          <option key={layer.level} value={layer.level} disabled={!layer.enabled}>
                            {levelLabel(layer.level, levelNames)}{layer.done ? ' done' : layer.enabled ? '' : ' locked'}
                          </option>
                        ))}
                      </select>
                      <select
                        className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                        value={snagTrade(snagCategory)}
                        onChange={(e) => setSnagCategory(e.target.value)}
                      >
                        <option value="civil">Civil</option>
                        <option value="mep">MEP</option>
                      </select>
                      <input
                        className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                        placeholder="Vendor (optional)"
                        value={snagVendor}
                        onChange={(e) => setSnagVendor(e.target.value)}
                      />

                      {needsDenager && denagerOptions.length === 1 && (
                        <div className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm sm:col-span-2">
                          <span className="text-xs text-ink-caption">Denager (auto)</span>
                          <div className="font-medium text-ink-primary">{denagerOptions[0].name}</div>
                        </div>
                      )}
                      {needsDenager && denagerOptions.length > 1 && (
                        <select
                          className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm sm:col-span-2"
                          value={snagDenagerId}
                          onChange={(e) => setSnagDenagerId(e.target.value)}
                          required
                        >
                          <option value="">Select denager…</option>
                          {denagerOptions.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      )}

                      {approverOptions.length === 1 && (
                        <div className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm sm:col-span-2">
                          <span className="text-xs text-ink-caption">Approver (auto)</span>
                          <div className="font-medium text-ink-primary">{approverOptions[0].name}</div>
                        </div>
                      )}
                      {approverOptions.length > 1 && (
                        <select
                          className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm sm:col-span-2"
                          value={snagApproverId}
                          onChange={(e) => setSnagApproverId(e.target.value)}
                        >
                          <option value="">Select approver…</option>
                          {approverOptions.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      )}
                      {approverOptions.length === 0 && canCreatePeople && (
                        <p className="text-xs text-ink-caption sm:col-span-2">
                          No approver in pool — you (creator) will approve.
                        </p>
                      )}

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
                      disabled={!canCreatePeople}
                      onClick={() => cameraRef.current?.click()}
                      className="mt-3 flex w-full items-center justify-center rounded-xl border-2 border-dashed border-border-subtle px-4 py-6 text-sm disabled:opacity-40"
                    >
                      {photoPreview ? (
                        <img src={photoPreview} alt="" className="max-h-36 rounded-lg object-contain" />
                      ) : (
                        'Tap photo (required)'
                      )}
                    </button>
                  </div>

                  <div className="shrink-0 border-t border-border-subtle px-4 py-3">
                    <button
                      type="submit"
                      disabled={
                        busy ||
                        !photoPath ||
                        !canCreatePeople ||
                        (needsDenager && !snagDenagerId)
                      }
                      className="w-full rounded-lg bg-primary px-3 py-2.5 text-sm font-medium text-white disabled:opacity-50"
                    >
                      Create {levelLabel(snagUnitLevel, levelNames)} snag
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-border-subtle bg-surface-raised">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-border-subtle text-xs uppercase text-ink-caption">
                  <tr>
                    <th className="px-3 py-2.5">Snag</th>
                    <th className="px-3 py-2.5">Level</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5">Stage</th>
                    <th className="px-3 py-2.5">Assigned</th>
                    <th className="px-3 py-2.5">Waiting on</th>
                    <th className="w-16 px-3 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-10 text-center text-ink-secondary">
                        No snags for this unit yet.
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => (
                      <tr
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => navigate(`/pcs/snag/items/${item.id}`)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') navigate(`/pcs/snag/items/${item.id}`);
                        }}
                        className="cursor-pointer border-b border-border-subtle/70 hover:bg-surface/80"
                      >
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-ink-primary">{item.title}</div>
                          <div className="text-xs text-ink-caption">
                            by {item.createdBy?.name || '—'}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold dark:bg-slate-800">
                            {levelLabel(item.unitLevel, levelNames)}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${snagTrade(item.category) === 'mep' ? 'bg-sky-100 text-sky-900' : 'bg-amber-100 text-amber-900'}`}>
                            {tradeLabel(item.category)}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              STATUS_CHIP[item.status] || 'bg-slate-100'
                            }`}
                          >
                            {STATUS_LABEL[item.status] || item.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-ink-secondary">
                          {item.denager?.name || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-ink-secondary">{waitingOnLabel(item)}</td>
                        <td className="px-3 py-2.5 text-right">
                          {(isAdmin ||
                            item.createdById === user?.id ||
                            item.createdBy?.id === user?.id) && (
                            <button
                              type="button"
                              className="text-xs text-rose-600 hover:underline"
                              onClick={(e) => {
                                e.stopPropagation();
                                void deleteSnag(item.id, item.title);
                              }}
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

        {/* —— Level people pools (collapsed accordion) —— */}
        {!selectedUnitId && tab === 'people' && (
          <div className="space-y-3">
            <p className="text-sm text-ink-secondary">
              Rename each level, then open it to set Snag, Denag, Civil approver, and MEP approver.
            </p>
            {!isAdmin && (
              <p className="text-sm text-amber-600">Admin only can edit pools and level names.</p>
            )}
            {isAdmin && (
              <div className="rounded-xl border border-border-subtle bg-surface-raised p-4">
                <h2 className="text-sm font-semibold text-ink-primary">Rename levels</h2>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {LEVELS.map((lvl) => (
                    <label key={lvl} className="text-xs text-ink-caption">
                      Level {lvl}
                      <input
                        className="mt-1 w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-ink-primary"
                        value={levelNameDraft[String(lvl)] || ''}
                        onChange={(e) => setLevelNameDraft((prev) => ({ ...prev, [String(lvl)]: e.target.value }))}
                      />
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void saveLevelNames()}
                  className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  Save level names
                </button>
              </div>
            )}
            {LEVELS.map((lvl) => {
              const open = openPeopleLevel === lvl;
              const n = countLevelPeople(lvl);
              return (
                <section
                  key={lvl}
                  className={`overflow-hidden rounded-xl border bg-surface-raised transition ${
                    open ? 'border-primary/40 shadow-sm' : 'border-border-subtle'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openLevelPanel(lvl)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left"
                  >
                    <span
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold ${
                        open
                          ? 'bg-primary text-white'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {lvl === 4 ? 'C' : `L${lvl}`}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink-primary">
                        {levelLabel(lvl, levelNames)}
                      </span>
                      <span className="block text-xs text-ink-caption">
                        {n === 0 ? 'No people assigned' : `${n} assigned`}
                      </span>
                    </span>
                    <svg
                      className={`h-4 w-4 text-ink-caption transition ${open ? 'rotate-180' : ''}`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  {open && (
                    <div className="border-t border-border-subtle px-4 pb-4 pt-3">
                      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                        {ROLES.map((role) => (
                          <div key={role.key}>
                            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-caption">
                              {role.label}
                            </div>
                            <PeopleSearchSelect
                              people={peopleSource}
                              selectedIds={poolDraft[lvl]?.[role.key] || []}
                              disabled={!isAdmin || busy}
                              onToggle={(userId) => togglePoolUser(lvl, role.key, userId)}
                            />
                          </div>
                        ))}
                      </div>
                      {isAdmin && (
                        <div className="mt-4 flex flex-wrap gap-2 border-t border-border-subtle pt-3">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void savePools()}
                            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={cancelLevelPanel}
                            className="rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-ink-secondary"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}

        {/* —— Add units / floors + Excel import —— */}
        {!selectedUnitId && tab === 'setup' && (
          <div className="space-y-6">
            {isAdmin && (
              <div className="rounded-xl border border-border-subtle bg-surface-raised p-4">
                <h2 className="text-sm font-semibold text-ink-primary">Import units (Excel)</h2>
                <p className="mt-1 text-xs text-ink-caption">
                  Format: Tower/Building → Floor → Type (unit/lobby/area) → Name. Download the
                  template, fill rows, then upload.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void downloadTemplate()}
                    className="rounded-lg border border-border-subtle px-3 py-2 text-sm font-medium"
                  >
                    Download template
                  </button>
                  <input
                    ref={importRef}
                    type="file"
                    accept=".xlsx,.xls"
                    className="hidden"
                    onChange={(e) => void importLocations(e.target.files?.[0] || null)}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => importRef.current?.click()}
                    className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                  >
                    Upload Excel
                  </button>
                </div>
                {importMsg && (
                  <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-300">{importMsg}</p>
                )}
              </div>
            )}

            {isAdmin && (
              <form onSubmit={addLocation} className="rounded-xl border border-border-subtle bg-surface-raised p-4">
                <h2 className="text-sm font-semibold text-ink-primary">Add one location</h2>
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
                    <option value="building">Building / Block</option>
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
              {locations.map((l) => (
                <li
                  key={l.id}
                  className="flex items-center gap-2 rounded-lg border border-border-subtle px-3 py-2 text-sm"
                >
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase dark:bg-slate-800">
                    {l.type}
                  </span>
                  <span className="font-medium">{l.name}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

export default SnagProjectDetailPage;
