import { useRef, useState } from 'react';
import api from '../../services/api';
import { ENTITY_TYPES } from './SnagHeatMap';
import type { SnagWorkfront } from './SnagWorkfrontManager';

type SheetSummary = {
  sheet: string;
  headerRow: number | null;
  columns: Record<string, string>;
  rows: number;
  byType: Record<string, number>;
  skippedReason?: string;
};

type GridSummary = {
  sheet: string;
  tower: string;
  type: string;
  headerRow: number;
  floors: string[];
  entities: number;
  points: number;
  pending: number;
  done: number;
  overdue: number;
  samplePoints: { title: string; contractor: string }[];
  sampleEntities: string[];
};

type SnagSync = {
  pendingNew: number;
  doneNew: number;
  closedExisting: number;
  dueUpdated: number;
  unchanged: number;
  reopenedInSheet: number;
};

type SnagListSync = {
  rows: number;
  created: number;
  updated: number;
  closed: number;
  unchanged: number;
  assigned: number;
  unknownAssignees: string[];
  unknownWorkfronts: { name: string; rows: string[] }[];
  missingWorkfrontRows: string[];
  incompleteRows: number;
  byStage: Record<string, number>;
  stageDiffs: string[];
  createdLocations: string[];
  duplicates?: number;
  duplicateRows?: string[];
  alreadyInSnagger?: number;
  expandedUnits?: number;
  errors: string[];
  sheets: { sheet: string; rows: number; missingColumns: string[] }[];
};

type ImportResult = {
  dryRun: boolean;
  created: number;
  skipped: number;
  createdByType: Record<string, number>;
  snags?: SnagSync | null;
  snagList?: SnagListSync | null;
  grids?: GridSummary[];
  rows: number;
  inferredFloors: number;
  sheets: SheetSummary[];
  sample: { sheet: string; row: number; tower: string; floor: string | null; floorInferred: boolean; type: string; name: string }[];
  errors: string[];
  errorCount: number;
};

const changeCount = (s?: SnagSync | null) =>
  s ? s.pendingNew + s.doneNew + s.closedExisting + s.dueUpdated : 0;

const listChangeCount = (s?: SnagListSync | null) => (s ? s.created + s.updated + s.closed : 0);

type ImportProgress = { phase: string; done: number; total: number; dryRun: boolean; bytes?: boolean; elapsedMs?: number };

const ImportProgressBar = ({ progress }: { progress: ImportProgress }) => {
  const pct = progress.total ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : null;
  const count = progress.bytes
    ? `${(progress.done / 1048576).toFixed(1)} / ${(progress.total / 1048576).toFixed(1)} MB`
    : progress.total
      ? `${progress.done.toLocaleString()} / ${progress.total.toLocaleString()} rows`
      : '';
  const secs = progress.elapsedMs ? Math.round(progress.elapsedMs / 1000) : 0;
  return (
    <div className="mt-3 rounded-lg border border-border-subtle bg-surface-raised p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-ink-primary">
          {progress.dryRun ? 'Preview' : 'Import'} · {progress.phase}…
        </span>
        <span className="text-ink-caption">
          {count}
          {pct != null ? ` · ${pct}%` : ''}
          {secs ? ` · ${secs}s` : ''}
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-border-subtle">
        {pct != null ? (
          <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${Math.max(pct, 2)}%` }} />
        ) : (
          <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
        )}
      </div>
      {!progress.dryRun && <p className="mt-1.5 text-[11px] text-ink-caption">The import keeps running on the server even if you leave this page.</p>}
    </div>
  );
};

const typeLabel = (key: string) => ENTITY_TYPES.find((t) => t.key === key)?.label || (key === 'building' ? 'Towers' : key === 'floor' ? 'Floors' : key);

const SnagLocationImportPanel = ({
  projectId,
  onImported,
  onDownloadTemplate,
  onExport,
  levelOptions,
  workfronts,
}: {
  projectId: string;
  onImported: () => Promise<void> | void;
  onDownloadTemplate: () => void;
  onExport: () => void;
  levelOptions: { value: number; label: string }[];
  workfronts: SnagWorkfront[];
}) => {
  const [unitLevel, setUnitLevel] = useState(1);
  const [includeDone, setIncludeDone] = useState(true);
  const [createLocations, setCreateLocations] = useState(true);
  const [mapTo, setMapTo] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const [sheetUrl, setSheetUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [defaultTower, setDefaultTower] = useState('');
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [done, setDone] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<ImportProgress | null>(null);

  const run = async (dryRun: boolean, source: { file?: File | null; sheetUrl?: string }) => {
    setBusy(true);
    setError('');
    setProgress({ phase: source.file ? 'Uploading file' : 'Fetching sheet', done: 0, total: 0, dryRun });
    try {
      const form = new FormData();
      if (source.file) form.append('file', source.file);
      else if (source.sheetUrl) form.append('sheetUrl', source.sheetUrl);
      form.append('dryRun', String(dryRun));
      form.append('unitLevel', String(unitLevel));
      form.append('includeDone', String(includeDone));
      form.append('createLocations', String(createLocations));
      if (defaultTower.trim()) form.append('defaultTower', defaultTower.trim());
      form.append('async', 'true');
      const { data: started } = await api.post(`/snag/projects/${projectId}/locations/import`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => {
          if (e.total) setProgress({ phase: 'Uploading file', done: e.loaded, total: e.total, dryRun, bytes: true });
        },
      });
      let data: ImportResult;
      if (started?.jobId) {
        for (;;) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          const { data: job } = await api.get(`/snag/projects/${projectId}/import-jobs/${started.jobId}`);
          setProgress({ phase: job.phase, done: job.done, total: job.total, dryRun, elapsedMs: job.elapsedMs });
          if (job.status === 'failed') throw { response: { data: { error: job.error || 'Import failed' } } };
          if (job.status === 'done') {
            data = job.result;
            break;
          }
        }
      } else {
        data = started;
      }
      if (dryRun) {
        setPreview(data);
        setDone(null);
      } else {
        setDone(data);
        setPreview(null);
        await onImported();
      }
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Import failed');
      if (err?.response?.data?.sheets) setPreview({ ...(err.response.data as ImportResult), created: 0, skipped: 0, rows: 0 } as ImportResult);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const source = file ? { file } : { sheetUrl: sheetUrl.trim() };
  const hasSource = !!file || !!sheetUrl.trim();

  const fixWorkfront = async (name: string, action: 'add' | 'alias') => {
    setBusy(true);
    setError('');
    try {
      if (action === 'add') {
        await api.post(`/snag/projects/${projectId}/workfronts`, { name });
      } else {
        const target = workfronts.find((w) => w.id === mapTo[name]);
        if (!target) return;
        await api.put(`/snag/projects/${projectId}/workfronts/${target.id}`, { aliases: [...target.aliases, name] });
      }
      await onImported();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Could not update workfronts');
      setBusy(false);
      return;
    }
    setBusy(false);
    await run(true, source);
  };

  return (
    <div>
      <p className="text-xs text-ink-caption">
        Use the template format. Mandatory: Snag point, Workfront, Floor, Unit, Category, Assignee, Vendor. Floor and Unit can be
        comma-separated (e.g. Floor 2,3,4 and Unit 1-15 creates units 201–215, 301–315…). You see a preview before anything is saved.
      </p>

      <div className="mt-3 grid gap-2">
        <input
          className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
          placeholder="Google Sheet link (sharing: anyone with the link can view)"
          value={sheetUrl}
          onChange={(e) => {
            setSheetUrl(e.target.value);
            setFile(null);
            setPreview(null);
          }}
        />
        <div className="grid grid-cols-3 gap-2 sm:flex">
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx"
            className="hidden"
            onChange={(e) => {
              const picked = e.target.files?.[0] || null;
              setFile(picked);
              setPreview(null);
              if (picked) {
                setSheetUrl('');
                void run(true, { file: picked });
              }
              if (fileRef.current) fileRef.current.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="rounded-lg border border-border-subtle px-3 py-2 text-sm font-medium"
          >
            <span className="block truncate">{file ? `File: ${file.name}` : 'Upload Excel'}</span>
          </button>
          <button
            type="button"
            onClick={onDownloadTemplate}
            className="rounded-lg border border-border-subtle px-3 py-2 text-sm font-medium"
          >
            Template
          </button>
          <button
            type="button"
            onClick={onExport}
            className="rounded-lg border border-border-subtle px-3 py-2 text-sm font-medium"
          >
            Export
          </button>
        </div>
      </div>
      <details className="mt-2 text-xs text-ink-secondary">
        <summary className="cursor-pointer font-medium text-primary">More options</summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <input
            className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
            placeholder="Tower name (optional)"
            value={defaultTower}
            onChange={(e) => setDefaultTower(e.target.value)}
          />
          <select
            className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
            value={unitLevel}
            onChange={(e) => setUnitLevel(Number(e.target.value))}
            title="Snag level for checklist snags"
          >
            {levelOptions.map((o) => (
              <option key={o.value} value={o.value}>
                Checklist snags at {o.label}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 sm:col-span-2">
            <input type="checkbox" checked={includeDone} onChange={(e) => setIncludeDone(e.target.checked)} />
            Record Done cells of checklist grids as closed snags
          </label>
        </div>
      </details>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-xs text-ink-secondary">
          <input type="checkbox" checked={createLocations} onChange={(e) => setCreateLocations(e.target.checked)} />
          Add new floors / units from the sheet
        </label>
        <button
          type="button"
          disabled={busy || !hasSource}
          onClick={() => void run(true, source)}
          className="w-full rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white disabled:opacity-50 sm:w-auto"
        >
          {busy ? 'Reading…' : 'Preview import'}
        </button>
      </div>

      {progress && <ImportProgressBar progress={progress} />}

      {error && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

      {preview && (
        <div className="mt-4 space-y-3 rounded-lg border border-border-subtle bg-surface p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink-primary">
              <strong>{preview.created}</strong> new locations
              {preview.rows ? ` · ${preview.rows} list rows` : ''}
              {preview.skipped ? ` · ${preview.skipped} already exist` : ''}
              {preview.inferredFloors ? ` · ${preview.inferredFloors} floors read from unit numbers` : ''}
            </p>
            <button
              type="button"
              disabled={busy || !(preview.created || changeCount(preview.snags) || listChangeCount(preview.snagList))}
              onClick={() => void run(false, source)}
              className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Import now
            </button>
          </div>
          {preview.snagList && (
            <div className="rounded-lg border border-border-subtle bg-surface-raised p-3 text-xs">
              <p className="text-sm font-semibold text-ink-primary">
                Snag list{' '}
                <span className="font-normal text-ink-caption">
                  · {preview.snagList.sheets.map((s) => `${s.sheet} (${s.rows} rows)`).join(' · ')}
                </span>
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(preview.snagList.expandedUnits ?? 0) > preview.snagList.rows && (
                  <span className="rounded-full bg-indigo-100 px-2.5 py-1 text-indigo-800">
                    {preview.snagList.rows} rows → {preview.snagList.expandedUnits} unit entries (floor × unit lists)
                  </span>
                )}
                <span className="rounded-full bg-rose-100 px-2.5 py-1 text-rose-800">{preview.snagList.created} new snags</span>
                <span className="rounded-full bg-violet-100 px-2.5 py-1 text-violet-800">{preview.snagList.assigned} with assignee task</span>
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-800">{preview.snagList.updated} updated</span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-800">{preview.snagList.closed} closed</span>
                <span className="rounded-full bg-surface px-2.5 py-1 text-ink-secondary">{preview.snagList.unchanged} unchanged</span>
                {preview.snagList.incompleteRows > 0 && (
                  <span className="rounded-full bg-red-600 px-2.5 py-1 font-semibold text-white">
                    {preview.snagList.incompleteRows} rows with problems (not imported)
                  </span>
                )}
                {(preview.snagList.duplicates ?? 0) > 0 && (
                  <span className="rounded-full bg-orange-500 px-2.5 py-1 font-semibold text-white">
                    {preview.snagList.duplicates} duplicate rows (skipped)
                  </span>
                )}
                {(preview.snagList.alreadyInSnagger ?? 0) > 0 && (
                  <span className="rounded-full bg-sky-100 px-2.5 py-1 text-sky-800">
                    {preview.snagList.alreadyInSnagger} already in Snagger (not added again)
                  </span>
                )}
              </div>
              {(preview.snagList.duplicateRows || []).length > 0 && (
                <details className="mt-2" open={(preview.snagList.duplicateRows || []).length <= 10}>
                  <summary className="cursor-pointer font-medium text-orange-700">
                    Duplicate rows in the sheet ({preview.snagList.duplicateRows!.length}) — every column is the same as an earlier row
                  </summary>
                  <ul className="mt-1 max-h-48 list-disc overflow-auto pl-5 text-ink-secondary">
                    {preview.snagList.duplicateRows!.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                </details>
              )}
              {Object.keys(preview.snagList.byStage || {}).length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-ink-caption">New snags by stage:</span>
                  {Object.entries(preview.snagList.byStage).map(([stage, n]) => (
                    <span key={stage} className="rounded-full border border-border-subtle bg-surface px-2 py-0.5 text-ink-secondary">
                      {stage}: <strong>{n}</strong>
                    </span>
                  ))}
                </div>
              )}
              {(preview.snagList.stageDiffs || []).length > 0 && (
                <details className="mt-2">
                  <summary className="cursor-pointer font-medium text-amber-700">
                    {preview.snagList.stageDiffs.length} snag(s) at a different stage in Snagger (kept as in Snagger)
                  </summary>
                  <ul className="mt-1 max-h-48 list-disc overflow-auto pl-5 text-ink-secondary">
                    {preview.snagList.stageDiffs.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                </details>
              )}
              {preview.snagList.sheets
                .filter((s) => s.missingColumns.length)
                .map((s) => (
                  <p key={s.sheet} className="mt-2 rounded bg-red-50 px-2 py-1.5 font-medium text-red-800 dark:bg-red-950/40 dark:text-red-200">
                    Sheet “{s.sheet}” has no column for: {s.missingColumns.join(', ')}. Add these columns (download the Template for the
                    exact layout).
                  </p>
                ))}
              {preview.snagList.unknownWorkfronts.length > 0 && (
                <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
                  <p className="font-semibold">Workfront not set up for this project — these rows are not imported</p>
                  <p className="mt-0.5 text-rose-800/80 dark:text-rose-200/80">Fix the name in the sheet and upload again, or add / map it here.</p>
                  {preview.snagList.unknownWorkfronts.map((u) => (
                    <div key={u.name} className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="font-medium">“{u.name}”</span>
                      <span className="text-rose-800/80 dark:text-rose-200/80">
                        {u.rows.length} row(s): {u.rows.slice(0, 4).map((r) => r.replace(/^.* row /, '#')).join(', ')}
                        {u.rows.length > 4 ? '…' : ''}
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void fixWorkfront(u.name, 'add')}
                        className="rounded bg-primary px-2 py-1 font-medium text-white disabled:opacity-50"
                      >
                        Add as new workfront
                      </button>
                      {workfronts.length > 0 && (
                        <>
                          <select
                            className="rounded border border-rose-200 bg-white px-2 py-1 text-ink-primary dark:bg-surface"
                            value={mapTo[u.name] || ''}
                            onChange={(e) => setMapTo({ ...mapTo, [u.name]: e.target.value })}
                          >
                            <option value="">Same as…</option>
                            {workfronts.map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={busy || !mapTo[u.name]}
                            onClick={() => void fixWorkfront(u.name, 'alias')}
                            className="rounded border border-rose-300 px-2 py-1 font-medium disabled:opacity-50"
                          >
                            Map
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {preview.snagList.missingWorkfrontRows.length > 0 && (
                <p className="mt-2 text-rose-700">
                  Workfront missing in {preview.snagList.missingWorkfrontRows.length} row(s):{' '}
                  {preview.snagList.missingWorkfrontRows.slice(0, 8).map((r) => r.replace(/^.* row /, '#')).join(', ')}
                </p>
              )}
              {preview.snagList.createdLocations.length > 0 && (
                <p className="mt-2 text-sky-800 dark:text-sky-300">New locations: {preview.snagList.createdLocations.join(' · ')}</p>
              )}
              {preview.snagList.unknownAssignees.length > 0 && (
                <p className="mt-2 text-rose-700">
                  Assignees not found as users (rows not imported): {preview.snagList.unknownAssignees.join(', ')}
                </p>
              )}
              {preview.snagList.errors.length > 0 && (
                <details className="mt-2" open={preview.snagList.errors.length <= 10}>
                  <summary className="cursor-pointer font-medium text-rose-700">Problems by row ({preview.snagList.errors.length})</summary>
                  <ul className="mt-1 max-h-60 list-disc overflow-auto pl-5 text-ink-secondary">
                    {preview.snagList.errors.map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
          {preview.snags && (
            <div className="flex flex-wrap gap-1.5 text-xs">
              <span className="rounded-full bg-rose-100 px-2.5 py-1 text-rose-800">{preview.snags.pendingNew} new pending snags</span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-800">{preview.snags.doneNew} new closed (Done)</span>
              <span className="rounded-full bg-sky-100 px-2.5 py-1 text-sky-800">{preview.snags.closedExisting} existing snags to close</span>
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-800">{preview.snags.dueUpdated} due dates updated</span>
              <span className="rounded-full bg-surface-raised px-2.5 py-1 text-ink-secondary">{preview.snags.unchanged} unchanged</span>
              {preview.snags.reopenedInSheet > 0 && (
                <span className="rounded-full bg-orange-100 px-2.5 py-1 text-orange-800" title="Closed in Snagger, but the sheet still shows a date. These are left closed.">
                  {preview.snags.reopenedInSheet} closed here but pending in sheet
                </span>
              )}
            </div>
          )}
          {(preview.grids || []).map((g) => (
            <div key={g.sheet} className="rounded-lg border border-border-subtle bg-surface-raised p-3 text-xs">
              <p className="text-sm font-semibold text-ink-primary">
                {g.sheet} <span className="font-normal text-ink-caption">· checklist grid · {g.tower} · {typeLabel(g.type)}</span>
              </p>
              <p className="mt-1 text-ink-secondary">
                {g.floors.length} floors ({g.floors.slice(0, 8).join(', ')}{g.floors.length > 8 ? '…' : ''}) · {g.entities} {typeLabel(g.type).toLowerCase()} ·{' '}
                {g.points} snag points · <strong className="text-rose-700">{g.pending} pending</strong>
                {g.overdue ? <> (<strong className="text-red-700">{g.overdue} overdue</strong>)</> : null} · {g.done} done
              </p>
              <p className="mt-1 text-ink-caption">Columns: {g.sampleEntities.join(' · ')}{g.entities > g.sampleEntities.length ? ' …' : ''}</p>
              <p className="mt-1 text-ink-caption">
                Snag points: {g.samplePoints.map((p) => `${p.title}${p.contractor ? ` (${p.contractor})` : ''}`).join(' · ')}
              </p>
            </div>
          ))}
          {Object.keys(preview.createdByType || {}).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(preview.createdByType).map(([type, count]) => (
                <span key={type} className="rounded-full bg-surface-raised px-2.5 py-1 text-xs text-ink-secondary">
                  {typeLabel(type)}: <strong>{count}</strong> new
                </span>
              ))}
            </div>
          )}
          <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-xs">
            <thead className="text-ink-caption">
              <tr>
                <th className="py-1 pr-2">Sheet</th>
                <th className="py-1 pr-2">Columns found</th>
                <th className="py-1 pr-2">Rows by type</th>
              </tr>
            </thead>
            <tbody>
              {(preview.sheets || []).map((s) => (
                <tr key={s.sheet} className="border-t border-border-subtle align-top">
                  <td className="py-1.5 pr-2 font-medium text-ink-primary">{s.sheet}</td>
                  <td className="py-1.5 pr-2 text-ink-secondary">
                    {s.skippedReason
                      ? <span className="text-amber-700">{s.skippedReason}</span>
                      : Object.entries(s.columns).map(([role, header]) => `${role}: "${header}"`).join(' · ')}
                  </td>
                  <td className="py-1.5 pr-2 text-ink-secondary">
                    {Object.entries(s.byType).map(([type, count]) => `${typeLabel(type)} ${count}`).join(' · ') || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {preview.sample?.length > 0 && (
            <details className="overflow-x-auto">
              <summary className="cursor-pointer text-xs font-medium text-primary">Sample rows</summary>
              <table className="mt-2 w-full min-w-[420px] text-left text-xs">
                <tbody>
                  {preview.sample.map((r) => (
                    <tr key={`${r.sheet}-${r.row}`} className="border-t border-border-subtle">
                      <td className="py-1 pr-2 text-ink-caption">{r.sheet} #{r.row}</td>
                      <td className="py-1 pr-2">{r.tower}</td>
                      <td className="py-1 pr-2">{r.floor ? `Floor ${r.floor}${r.floorInferred ? ' (from number)' : ''}` : 'Floor not set'}</td>
                      <td className="py-1 pr-2">{typeLabel(r.type)}</td>
                      <td className="py-1 pr-2 font-medium">{r.name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
          {preview.errorCount > 0 && (
            <p className="text-xs text-amber-700">
              {preview.errorCount} rows skipped: {preview.errors.slice(0, 4).join(' · ')}
            </p>
          )}
        </div>
      )}

      {done && (
        <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Imported {done.created} new locations
          {done.snags
            ? ` · ${done.snags.pendingNew} pending and ${done.snags.doneNew} closed snags added · ${done.snags.closedExisting} closed · ${done.snags.dueUpdated} due dates updated`
            : ''}
          {done.snagList
            ? ` · snag list: ${done.snagList.created} new, ${done.snagList.updated} updated, ${done.snagList.closed} closed`
            : ''}
          .
        </p>
      )}
    </div>
  );
};

export default SnagLocationImportPanel;
