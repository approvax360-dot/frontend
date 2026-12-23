import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { confirmDelete } from '../../components/Common/confirmDelete';
import { useAuth } from '../../contexts/AuthContext';
import PcsProjectNav from '../../pcs/components/PcsProjectNav';
import SnagLocationImportPanel from './SnagLocationImportPanel';
import SnagWorkfrontManager, { type SnagWorkfront } from './SnagWorkfrontManager';
import SnagLocationList from './SnagLocationList';
import SnagStatusBoard from './SnagStatusBoard';
import SnagDrawer from './SnagDrawer';
import { stampGeoPhoto, startGeoFix, type GeoFix, type PhotoGeo } from './geoStamp';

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
  dueDate?: string | null;
  subUnit?: string | null;
  subCategory?: string | null;
  categoryLabel?: string | null;
  createdById?: string;
  denagerId?: string | null;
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
  openCivil?: number;
  openMep?: number;
  overdueCount?: number;
  totalCount: number;
  sortOrder?: number;
  towerId?: string | null;
  towerName?: string | null;
  floorName?: string | null;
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
  overdue?: number;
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

const STICKY_LEFT =
  'sticky left-0 z-10 w-[18rem] min-w-[18rem] max-w-[18rem] shadow-[1px_0_0_0_rgb(148_163_184/0.3)]';
const STICKY_RIGHT = 'sticky right-0 z-10 min-w-[4rem] shadow-[-1px_0_0_0_rgb(148_163_184/0.3)]';
const DENAGE_BTN =
  'inline-flex items-center rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-600 active:bg-amber-700';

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

/** Snag photos are stored on Cloudinary; returns the hosted URL. */
async function uploadPhoto(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await api.post('/snag/photos', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.url as string;
}

const BATCH_SNAG_TARGET = 400;
const BATCH_MAX_UNITS = 150;
const BATCH_CONCURRENCY = 3;

/**
 * Groups units by workfront + tower + floor, then packs them into batches of roughly
 * BATCH_SNAG_TARGET snags so a project with tens of thousands of snags loads in parallel chunks.
 */
function planUnitBatches(board: UnitBoardRow[]): string[][] {
  const groups = new Map<string, UnitBoardRow[]>();
  for (const u of board) {
    if (!u.totalCount) continue;
    const key = `${u.type}|${u.towerName || u.parentName || ''}|${u.floorName || ''}`;
    const list = groups.get(key);
    if (list) list.push(u);
    else groups.set(key, [u]);
  }
  const batches: string[][] = [];
  let cur: string[] = [];
  let curCount = 0;
  const flush = () => {
    if (cur.length) batches.push(cur);
    cur = [];
    curCount = 0;
  };
  for (const units of groups.values()) {
    const groupCount = units.reduce((s, u) => s + u.totalCount, 0);
    if (curCount && curCount + groupCount > BATCH_SNAG_TARGET) flush();
    for (const u of units) {
      if (cur.length && (curCount + u.totalCount > BATCH_SNAG_TARGET || cur.length >= BATCH_MAX_UNITS)) flush();
      cur.push(u.id);
      curCount += u.totalCount;
    }
  }
  flush();
  return batches;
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
  const [isManager, setIsManager] = useState(false);
  const canManage = isAdmin || isManager;
  const [managers, setManagers] = useState<Person[]>([]);
  const [managerDraft, setManagerDraft] = useState<string[]>([]);

  const [projectName, setProjectName] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [workfronts, setWorkfronts] = useState<SnagWorkfront[]>([]);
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
  const [photoGeo, setPhotoGeo] = useState<PhotoGeo | null>(null);
  const geoFixRef = useRef<Promise<GeoFix | null> | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  // setup locations
  const [setupDrawer, setSetupDrawer] = useState<'workfront' | 'upload' | 'location' | null>(null);
  const [locName, setLocName] = useState('');
  const [locType, setLocType] = useState('building');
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

  // Snag rows load per unit batch after the board paints; these track what's in memory.
  const [loadedUnits, setLoadedUnits] = useState<Set<string>>(() => new Set());
  const [batchProgress, setBatchProgress] = useState({ done: 0, total: 0 });
  const loadGenRef = useRef(0);
  const loadedRef = useRef<Set<string>>(new Set());
  const inflightRef = useRef<Map<string, Promise<void>>>(new Map());

  const fetchUnits = useCallback(
    (unitIds: string[], opts?: { force?: boolean }): Promise<void> => {
      const gen = loadGenRef.current;
      const ids = opts?.force
        ? unitIds
        : unitIds.filter((id) => !loadedRef.current.has(id) && !inflightRef.current.has(id));
      if (!ids.length) {
        const pending = unitIds.map((id) => inflightRef.current.get(id)).filter(Boolean) as Promise<void>[];
        return Promise.all(pending).then(() => undefined);
      }
      const p = api
        .get(`/snag/projects/${projectId}/items`, { params: { locationIds: ids.join(',') } })
        .then(({ data }) => {
          if (gen !== loadGenRef.current) return;
          const idSet = new Set(ids);
          const rows: SnagItem[] = data?.items || [];
          setItems((prev) => [
            ...prev.filter((i) => !idSet.has(i.locationId || i.location?.id || '')),
            ...rows,
          ]);
          ids.forEach((id) => loadedRef.current.add(id));
          setLoadedUnits(new Set(loadedRef.current));
        })
        .finally(() => {
          ids.forEach((id) => {
            if (inflightRef.current.get(id) === p) inflightRef.current.delete(id);
          });
        });
      ids.forEach((id) => inflightRef.current.set(id, p));
      return p;
    },
    [projectId],
  );

  const startBatchLoading = useCallback(
    (board: UnitBoardRow[]) => {
      const gen = ++loadGenRef.current;
      loadedRef.current = new Set(board.filter((u) => !u.totalCount).map((u) => u.id));
      inflightRef.current = new Map();
      setItems([]);
      setLoadedUnits(new Set(loadedRef.current));
      const batches = planUnitBatches(board);
      setBatchProgress({ done: 0, total: batches.length });
      let next = 0;
      const worker = async () => {
        while (gen === loadGenRef.current && next < batches.length) {
          const batch = batches[next++];
          try {
            await fetchUnits(batch);
          } catch {
            /* the unit will be retried when opened */
          }
          if (gen === loadGenRef.current) setBatchProgress((p) => ({ ...p, done: p.done + 1 }));
        }
      };
      for (let i = 0; i < Math.min(BATCH_CONCURRENCY, batches.length); i++) void worker();
    },
    [fetchUnits],
  );

  const load = useCallback(async (opts?: { keepItems?: boolean }) => {
    if (!projectId) return;
    if (!opts?.keepItems) setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/snag/projects/${projectId}`, { params: { lite: 1 } });
      if (!opts?.keepItems) startBatchLoading(data.unitBoard || []);
      setProjectName(data.project?.name || 'Project');
      const manages = isAdmin || !!data.canManage;
      setIsManager(!!data.canManage);
      setManagers(data.managers || []);
      setManagerDraft((data.managers || []).map((m: Person) => m.id));
      setMembers(data.members || []);
      setLocations(data.locations || []);
      setWorkfronts(data.workfronts || []);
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

      if (manages) {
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
  }, [projectId, isAdmin, startBatchLoading]);

  /** After a create/delete in one unit: refresh counts and only that unit's rows. */
  const refreshUnit = useCallback(
    async (unitId: string) => {
      await Promise.all([load({ keepItems: true }), unitId ? fetchUnits([unitId], { force: true }) : Promise.resolve()]);
    },
    [load, fetchUnits],
  );

  const saveManagers = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.put(`/snag/projects/${projectId}/managers`, { userIds: managerDraft });
      setManagers(data.managers || []);
      setManagerDraft((data.managers || []).map((m: Person) => m.id));
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to save project managers');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void load();
  }, [load]);

  // Opening a unit jumps its rows ahead of the background batches.
  useEffect(() => {
    if (loading || !selectedUnitId || loadedRef.current.has(selectedUnitId)) return;
    fetchUnits([selectedUnitId]).catch((e: any) => {
      setError(e?.response?.data?.error || 'Failed to load snags for this unit');
    });
  }, [loading, selectedUnitId, fetchUnits]);

  const unitRowsLoading = !!selectedUnitId && !loadedUnits.has(selectedUnitId);

  const canDenage = (item: SnagItem) =>
    (item.status === 'awaiting_denage' || item.status === 'clarification') &&
    !!item.denagerId &&
    item.denagerId === user?.id;
  const openDenage = (snagId: string) => navigate(`/pcs/snag/items/${snagId}?denage=1`);

  const selectedUnit = useMemo(
    () => unitBoard.find((u) => u.id === selectedUnitId) || locations.find((l) => l.id === selectedUnitId),
    [unitBoard, locations, selectedUnitId],
  );
  const selectedFloor = useMemo(() => {
    const unit = unitBoard.find((u) => u.id === selectedUnitId);
    const digits = unit?.name.match(/(\d{3,4})\s*$/)?.[1];
    const inferred = digits ? (Math.floor(Number(digits) / 100) === 0 ? 'Ground' : String(Math.floor(Number(digits) / 100))) : '';
    const floor = unit?.floorName || inferred;
    if (!floor) return '';
    return /^\d+$/.test(floor) ? `Floor ${floor}` : floor;
  }, [unitBoard, selectedUnitId]);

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
        (item.vendorName || '').toLowerCase().includes(q) ||
        (item.subUnit || '').toLowerCase().includes(q) ||
        (item.denager?.name || '').toLowerCase().includes(q) ||
        (item.createdBy?.name || '').toLowerCase().includes(q)
      );
    });
  }, [unitItems, search, filterStage, filterLevel, filterTrade]);

  const parentOptions = useMemo(
    () => locations.filter((l) => l.type === 'building' || l.type === 'floor'),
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
    setPhotoGeo(null);
    setSnagDenagerId(denagerOptions.length === 1 ? denagerOptions[0].id : '');
    setSnagApproverId(approverOptions.length === 1 ? approverOptions[0].id : '');
  };

  const openCamera = () => {
    geoFixRef.current = startGeoFix();
    cameraRef.current?.click();
  };

  const onPickPhoto = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      const unitName = (selectedUnit as { name?: string } | undefined)?.name;
      const stamped = await stampGeoPhoto(
        file,
        [projectName, unitName].filter(Boolean).join(' · '),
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
        photoGeo: photoGeo || undefined,
      });
      resetCreateForm();
      setShowCreate(false);
      await refreshUnit(selectedUnitId);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to create snag');
    } finally {
      setBusy(false);
    }
  };

  const deleteSnag = async (id: string, title: string) => {
    const confirmed = await confirmDelete({
      title: 'Delete snag',
      message: 'The snag, its photos and its open tasks will be removed.',
      itemName: title,
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      await api.delete(`/snag/items/${id}`);
      await refreshUnit(selectedUnitId);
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
      a.download = 'snag_list_template.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to download template');
    }
  };

  const exportSnags = async () => {
    try {
      const res = await api.get(`/snag/projects/${projectId}/snags/export`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `snag_list_${(projectName || 'project').replace(/[^\w-]+/g, '_')}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to export snags');
    }
  };

  const snagCounts = useMemo(() => Object.fromEntries(unitBoard.map((u) => [u.id, u.totalCount ?? 0])), [unitBoard]);

  const peopleSource = canManage ? orgUsers : members.map((m) => m.user);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-ink-caption">Loading…</div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-surface">
      <div className="hidden shrink-0 sm:block">
        <PcsProjectNav projectName={projectName} />
      </div>
      <div className="shrink-0 border-b border-border-subtle bg-surface-raised px-3 py-3 sm:px-6">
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
        <h1 className="mt-1 truncate text-base font-semibold text-ink-primary sm:text-lg">
          {selectedUnitId
            ? `${(selectedUnit as any)?.name || 'Unit'} · ${projectName}`
            : projectName}
        </h1>
        {!selectedUnitId && (
          <div className="-mx-1 mt-3 flex gap-1 overflow-x-auto px-1">
            {(['units', 'people', 'setup'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium capitalize ${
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

      <div className="min-h-0 flex-1 overflow-auto px-3 py-3 sm:px-6 sm:py-4">
        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* —— Unit board —— */}
        {!selectedUnitId && tab === 'units' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
              {[
                { label: 'Current snags', value: dashboard.total },
                { label: 'Civil', value: dashboard.civil },
                { label: 'MEP', value: dashboard.mep },
                { label: 'Yet to start', value: dashboard.yetToStart },
                { label: 'Under progress', value: dashboard.underProgress },
                { label: 'Done', value: dashboard.done },
                { label: 'Rejected', value: dashboard.rejected },
                { label: 'Overdue', value: dashboard.overdue ?? 0 },
              ].map((card) => (
                <div key={card.label} className="rounded-xl border border-border-subtle bg-surface-raised px-3 py-2 sm:py-3">
                  <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-ink-caption">{card.label}</p>
                  <p className="mt-0.5 text-xl font-semibold text-ink-primary sm:mt-1 sm:text-2xl">{card.value}</p>
                </div>
              ))}
            </div>
            {batchProgress.total > 0 && batchProgress.done < batchProgress.total && (
              <div className="flex items-center gap-2 text-xs text-ink-caption">
                <div className="h-1 w-32 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${Math.round((batchProgress.done / batchProgress.total) * 100)}%` }}
                  />
                </div>
                Loading snag details {batchProgress.done}/{batchProgress.total} batches — open any unit, it loads first
              </div>
            )}
            <SnagStatusBoard units={unitBoard} workfronts={workfronts} onOpen={openUnit} />
          </div>
        )}

        {/* —— Unit snag list (current table) —— */}
        {selectedUnitId && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <input
                className="col-span-2 min-w-[10rem] flex-1 rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm"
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
                      onClick={openCamera}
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

            <div className="space-y-2 md:hidden">
              {filteredItems.length === 0 ? (
                <p className="rounded-xl border border-border-subtle bg-surface-raised px-3 py-10 text-center text-sm text-ink-secondary">
                  {unitRowsLoading ? 'Loading snags…' : 'No snags for this unit yet.'}
                </p>
              ) : (
                filteredItems.map((item) => {
                  const overdue =
                    !!item.dueDate && item.status !== 'closed' && item.status !== 'rejected' && item.dueDate < new Date().toISOString().slice(0, 10);
                  const showDenage = canDenage(item);
                  return (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(`/pcs/snag/items/${item.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') navigate(`/pcs/snag/items/${item.id}`);
                      }}
                      className="rounded-xl border border-border-subtle bg-surface-raised p-3 active:bg-surface"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-sm font-semibold text-ink-primary">{item.title}</p>
                          <p className="mt-0.5 truncate text-xs text-ink-caption">
                            {item.subCategory ? `${item.categoryLabel ? `${item.categoryLabel} / ` : ''}${item.subCategory} · ` : ''}
                            by {item.createdBy?.name || '—'}
                          </p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_CHIP[item.status] || 'bg-slate-100'}`}>
                          {STATUS_LABEL[item.status] || item.status}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                        {item.subUnit && (
                          <span className="rounded bg-indigo-100 px-1.5 py-0.5 font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                            {item.subUnit}
                          </span>
                        )}
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold dark:bg-slate-800">{levelLabel(item.unitLevel, levelNames)}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${snagTrade(item.category) === 'mep' ? 'bg-sky-100 text-sky-900' : 'bg-amber-100 text-amber-900'}`}
                        >
                          {tradeLabel(item.category)}
                        </span>
                        {item.dueDate && (
                          <span
                            className={`rounded px-1.5 py-0.5 font-semibold ${
                              overdue ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            Due {item.dueDate.split('-').reverse().join('-')}
                          </span>
                        )}
                      </div>
                      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                        <div className="min-w-0">
                          <dt className="text-ink-caption">Vendor</dt>
                          <dd className="truncate font-medium text-ink-primary">{item.vendorName || '—'}</dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-ink-caption">Floor</dt>
                          <dd className="truncate text-ink-secondary">{selectedFloor || '—'}</dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-ink-caption">Assigned</dt>
                          <dd className="truncate text-ink-secondary">{item.denager?.name || '—'}</dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-ink-caption">Waiting on</dt>
                          <dd className="truncate text-ink-secondary">{waitingOnLabel(item)}</dd>
                        </div>
                      </dl>
                      {(showDenage || isAdmin) && (
                        <div className="mt-2 flex justify-end gap-2 border-t border-border-subtle/70 pt-2">
                          {showDenage && (
                            <button
                              type="button"
                              className={DENAGE_BTN}
                              onClick={(e) => {
                                e.stopPropagation();
                                openDenage(item.id);
                              }}
                            >
                              Denage
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              className="rounded-lg px-3 py-1.5 text-xs font-medium text-rose-600 active:bg-rose-50"
                              onClick={(e) => {
                                e.stopPropagation();
                                void deleteSnag(item.id, item.title);
                              }}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="hidden overflow-x-auto rounded-xl border border-border-subtle bg-surface-raised md:block">
              <table className="w-full whitespace-nowrap text-left text-sm">
                <thead className="border-b border-border-subtle text-xs uppercase text-ink-caption">
                  <tr>
                    <th className={`${STICKY_LEFT} bg-surface-raised px-3 py-2.5`}>Snag</th>
                    <th className="px-3 py-2.5">Sub unit</th>
                    <th className="px-3 py-2.5">Floor</th>
                    <th className="px-3 py-2.5">Vendor</th>
                    <th className="px-3 py-2.5">Due</th>
                    <th className="px-3 py-2.5">Level</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5">Stage</th>
                    <th className="px-3 py-2.5">Assigned</th>
                    <th className="px-3 py-2.5">Waiting on</th>
                    <th className={`${STICKY_RIGHT} bg-surface-raised px-3 py-2.5`} />
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="px-3 py-10 text-center text-ink-secondary">
                        {unitRowsLoading ? 'Loading snags…' : 'No snags for this unit yet.'}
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
                        className="group cursor-pointer border-b border-border-subtle/70 hover:bg-surface/80"
                      >
                        <td className={`${STICKY_LEFT} bg-surface-raised px-3 py-2.5 group-hover:bg-surface`}>
                          <div className="truncate font-medium text-ink-primary" title={item.title}>
                            {item.title}
                          </div>
                          <div
                            className="truncate text-xs text-ink-caption"
                            title={[item.categoryLabel, item.subCategory, item.createdBy?.name ? `by ${item.createdBy.name}` : ''].filter(Boolean).join(' · ')}
                          >
                            {item.subCategory ? `${item.categoryLabel ? `${item.categoryLabel} / ` : ''}${item.subCategory} · ` : ''}
                            by {item.createdBy?.name || '—'}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          {item.subUnit ? (
                            <span
                              className="inline-block max-w-full truncate rounded bg-indigo-100 px-1.5 py-0.5 text-xs font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"
                              title={item.subUnit}
                            >
                              {item.subUnit}
                            </span>
                          ) : (
                            <span className="text-ink-caption">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-ink-secondary">{selectedFloor || '—'}</td>
                        <td className="max-w-[14rem] truncate px-3 py-2.5 font-medium text-ink-primary" title={item.vendorName || ''}>
                          {item.vendorName || <span className="font-normal text-ink-caption">—</span>}
                        </td>
                        <td className="px-3 py-2.5">
                          {item.dueDate ? (
                            <span
                              className={`whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-semibold ${
                                item.status !== 'closed' && item.status !== 'rejected' && item.dueDate < new Date().toISOString().slice(0, 10)
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {item.dueDate.split('-').reverse().join('-')}
                            </span>
                          ) : (
                            <span className="text-ink-caption">—</span>
                          )}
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
                        <td className="max-w-[12rem] truncate px-3 py-2.5 text-ink-secondary" title={item.denager?.name || ''}>
                          {item.denager?.name || '—'}
                        </td>
                        <td className="max-w-[14rem] truncate px-3 py-2.5 text-ink-secondary" title={waitingOnLabel(item)}>
                          {waitingOnLabel(item)}
                        </td>
                        <td className={`${STICKY_RIGHT} bg-surface-raised px-3 py-2.5 text-right group-hover:bg-surface`}>
                          <div className="flex items-center justify-end gap-2">
                            {canDenage(item) && (
                              <button
                                type="button"
                                className={DENAGE_BTN}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openDenage(item.id);
                                }}
                              >
                                Denage
                              </button>
                            )}
                            {isAdmin && (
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
                          </div>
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
            {!canManage && (
              <p className="text-sm text-amber-600">Only admins and snag project managers can edit pools and level names.</p>
            )}
            <div className="rounded-xl border border-border-subtle bg-surface-raised p-3 sm:p-4">
              <h2 className="text-sm font-semibold text-ink-primary">Snag project managers</h2>
              <p className="mt-0.5 text-xs text-ink-caption">
                Can upload Excel, add units and workfronts, and set level people for this project — without being an org admin.
              </p>
              {isAdmin ? (
                <>
                  <div className="mt-3 max-w-md">
                    <PeopleSearchSelect
                      people={orgUsers}
                      selectedIds={managerDraft}
                      disabled={busy}
                      onToggle={(userId) =>
                        setManagerDraft((prev) => (prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]))
                      }
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy || [...managerDraft].sort().join() === managers.map((m) => m.id).sort().join()}
                    onClick={() => void saveManagers()}
                    className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                  >
                    Save managers
                  </button>
                </>
              ) : (
                <p className="mt-2 text-sm text-ink-secondary">{managers.map((m) => m.name).join(', ') || 'None'}</p>
              )}
            </div>
            {canManage && (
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
                              disabled={!canManage || busy}
                              onToggle={(userId) => togglePoolUser(lvl, role.key, userId)}
                            />
                          </div>
                        ))}
                      </div>
                      {canManage && (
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
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              {canManage && (
                <>
                  <button
                    type="button"
                    onClick={() => setSetupDrawer('upload')}
                    className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white"
                  >
                    Upload Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => setSetupDrawer('workfront')}
                    className="rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm font-medium text-ink-primary"
                  >
                    + Workfront
                  </button>
                  <button
                    type="button"
                    onClick={() => setSetupDrawer('location')}
                    className="rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm font-medium text-ink-primary"
                  >
                    + Location
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => void downloadTemplate()}
                className="rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm font-medium text-ink-primary"
              >
                Template
              </button>
              <button
                type="button"
                onClick={() => void exportSnags()}
                className="rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm font-medium text-ink-primary"
              >
                Export
              </button>
            </div>

            <div className="rounded-xl border border-border-subtle bg-surface-raised p-3 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-ink-primary">Workfronts ({workfronts.length})</h2>
                <button type="button" onClick={() => setSetupDrawer('workfront')} className="text-xs font-medium text-primary">
                  {canManage ? 'Manage' : 'View'}
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {workfronts.length === 0 ? (
                  <span className="text-xs text-ink-caption">None yet — add workfronts before uploading.</span>
                ) : (
                  workfronts.map((w) => (
                    <span key={w.id} className="rounded-full border border-border-subtle bg-surface px-2.5 py-1 text-xs text-ink-secondary">
                      {w.name} · <strong className="text-ink-primary">{locations.filter((l) => l.type === w.key).length}</strong>
                    </span>
                  ))
                )}
              </div>
            </div>

            {projectId && (
              <SnagDrawer open={setupDrawer === 'workfront'} title={`Workfronts (${workfronts.length})`} onClose={() => setSetupDrawer(null)}>
                <SnagWorkfrontManager projectId={projectId} workfronts={workfronts} locations={locations} canEdit={canManage} onChanged={load} />
              </SnagDrawer>
            )}
            {canManage && projectId && (
              <SnagDrawer open={setupDrawer === 'upload'} title="Upload snag list" onClose={() => setSetupDrawer(null)} wide>
                <SnagLocationImportPanel
                  projectId={projectId}
                  onImported={load}
                  onDownloadTemplate={() => void downloadTemplate()}
                  onExport={() => void exportSnags()}
                  workfronts={workfronts}
                  levelOptions={LEVELS.map((lvl) => ({ value: lvl, label: levelLabel(lvl, levelNames) }))}
                />
              </SnagDrawer>
            )}

            {canManage && (
              <SnagDrawer open={setupDrawer === 'location'} title="Add location" onClose={() => setSetupDrawer(null)}>
              <form onSubmit={addLocation}>
                <div className="grid gap-2">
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
                    {workfronts.map((w) => (
                      <option key={w.key} value={w.key}>
                        {w.name}
                      </option>
                    ))}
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
              </SnagDrawer>
            )}
            {projectId && (
              <SnagLocationList
                projectId={projectId}
                locations={locations}
                workfronts={workfronts}
                snagCounts={snagCounts}
                canEdit={canManage}
                onChanged={load}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default SnagProjectDetailPage;
