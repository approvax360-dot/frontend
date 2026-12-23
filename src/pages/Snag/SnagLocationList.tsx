import { useMemo, useState } from 'react';
import api from '../../services/api';
import { confirmDelete } from '../../components/Common/confirmDelete';
import { ENTITY_TYPES } from './SnagHeatMap';
import type { SnagWorkfront } from './SnagWorkfrontManager';

type Location = { id: string; name: string; type: string; parentId?: string | null };

type Draft = { name: string; type: string; parentId: string };

const SnagLocationList = ({
  projectId,
  locations,
  workfronts,
  snagCounts,
  canEdit,
  onChanged,
}: {
  projectId: string;
  locations: Location[];
  workfronts: SnagWorkfront[];
  snagCounts: Record<string, number>;
  canEdit: boolean;
  onChanged: () => Promise<void> | void;
}) => {
  const typeName = (type: string) =>
    type === 'building'
      ? 'Tower'
      : type === 'floor'
        ? 'Floor'
        : workfronts.find((w) => w.key === type)?.name || ENTITY_TYPES.find((t) => t.key === type)?.label.replace(/s$/, '') || type;
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({ name: '', type: 'unit', parentId: '' });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const byId = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);
  const parentOptions = useMemo(() => locations.filter((l) => l.type === 'building' || l.type === 'floor'), [locations]);
  const pathOf = (l: Location) => {
    const parent = l.parentId ? byId.get(l.parentId) : undefined;
    const grand = parent?.parentId ? byId.get(parent.parentId) : undefined;
    return [grand?.name, parent ? (parent.type === 'floor' ? `Floor ${parent.name}` : parent.name) : undefined].filter(Boolean).join(' · ');
  };
  const parentLabel = (l: Location) => {
    if (l.type === 'floor') {
      const tower = l.parentId ? byId.get(l.parentId) : undefined;
      return `${tower ? `${tower.name} · ` : ''}Floor ${l.name}`;
    }
    return `Tower ${l.name}`;
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return locations
      .filter((l) => !typeFilter || l.type === typeFilter)
      .filter((l) => !q || l.name.toLowerCase().includes(q) || pathOf(l).toLowerCase().includes(q))
      .map((l) => ({ ...l, path: pathOf(l) }))
      .sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }) || a.name.localeCompare(b.name, undefined, { numeric: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locations, query, typeFilter, byId]);

  const typesPresent = useMemo(() => [...new Set(locations.map((l) => l.type))], [locations]);

  const startEdit = (l: Location) => {
    setEditingId(l.id);
    setDraft({ name: l.name, type: l.type, parentId: l.parentId || '' });
    setError('');
  };

  const save = async (l: Location) => {
    setBusyId(l.id);
    setError('');
    try {
      await api.put(`/snag/projects/${projectId}/locations/${l.id}`, {
        name: draft.name,
        type: draft.type,
        parentId: draft.parentId || null,
      });
      setEditingId(null);
      await onChanged();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to save workfront');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (l: Location) => {
    const confirmed = await confirmDelete({
      title: `Remove ${typeName(l.type).toLowerCase()}`,
      itemName: l.name,
      actionLabel: 'Remove',
    });
    if (!confirmed) return;
    setBusyId(l.id);
    setError('');
    try {
      try {
        await api.delete(`/snag/projects/${projectId}/locations/${l.id}`);
      } catch (err: any) {
        const data = err?.response?.data;
        if (err?.response?.status === 409 && data?.needsForce) {
          const force = await confirmDelete({
            title: 'Remove with snags',
            message: `${data.error}\nThis deletes ${data.snags} snag(s) and closes their tasks.`,
            itemName: l.name,
            confirmText: 'DELETE',
            actionLabel: 'Delete all',
          });
          if (!force) return;
          await api.delete(`/snag/projects/${projectId}/locations/${l.id}`, { params: { force: 'true' } });
        } else {
          throw err;
        }
      }
      await onChanged();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to remove workfront');
    } finally {
      setBusyId(null);
    }
  };

  const bulkDelete = async (ids: string[], label: string) => {
    if (!ids.length) return;
    const confirmed = await confirmDelete({
      title: 'Delete locations',
      itemName: label,
      confirmText: 'DELETE',
    });
    if (!confirmed) return;
    setBulkBusy(true);
    setError('');
    try {
      try {
        await api.post(`/snag/projects/${projectId}/locations/bulk-delete`, { ids });
      } catch (err: any) {
        const data = err?.response?.data;
        if (err?.response?.status === 409 && data?.needsForce) {
          const force = await confirmDelete({
            title: 'Delete with snags',
            message: `${data.error}\nThis deletes ${data.snags} snag(s) and closes their tasks.`,
            itemName: label,
            confirmText: 'DELETE',
            actionLabel: 'Delete all',
          });
          if (!force) return;
          await api.post(`/snag/projects/${projectId}/locations/bulk-delete`, { ids, force: true });
        } else {
          throw err;
        }
      }
      setSelected(new Set());
      await onChanged();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to delete');
    } finally {
      setBulkBusy(false);
    }
  };

  const visibleIds = rows.map((l) => l.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleVisible = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) visibleIds.forEach((id) => next.delete(id));
      else visibleIds.forEach((id) => next.add(id));
      return next;
    });

  const input = 'rounded-lg border border-border-subtle bg-surface px-2 py-1 text-sm';

  return (
    <div className="rounded-xl border border-border-subtle bg-surface-raised p-3 sm:p-4">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-2 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink-primary">Units & locations ({locations.length})</span>
          <span className="block truncate text-xs text-ink-caption">
            {typesPresent.map((t) => `${typeName(t)} ${locations.filter((l) => l.type === t).length}`).join(' · ') || 'None yet'}
          </span>
        </span>
        <svg className={`h-4 w-4 shrink-0 text-ink-caption transition ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
      <>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex w-full gap-2 sm:w-auto">
          <input className={`${input} min-w-0 flex-1 sm:w-48 sm:flex-none`} placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select className={input} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">All types</option>
            {typesPresent.map((t) => (
              <option key={t} value={t}>
                {typeName(t)}
              </option>
            ))}
          </select>
        </div>
        {canEdit && locations.length > 0 && (
          <div className="flex w-full gap-2 sm:w-auto">
            <button
              type="button"
              disabled={bulkBusy || selected.size === 0}
              onClick={() => void bulkDelete([...selected], `${selected.size} selected location(s)`)}
              className="flex-1 rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-700 disabled:opacity-40 sm:flex-none"
            >
              Delete selected ({selected.size})
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void bulkDelete(locations.map((l) => l.id), `ALL ${locations.length} locations of this project`)}
              className="flex-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 sm:flex-none"
            >
              Delete all
            </button>
          </div>
        )}
      </div>
      {error && <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      <div className="mt-3 max-h-[28rem] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-surface-raised text-xs text-ink-caption">
            <tr>
              {canEdit && (
                <th className="w-8 py-1.5 pr-2">
                  <input type="checkbox" aria-label="Select all shown" checked={allVisibleSelected} onChange={toggleVisible} className="h-4 w-4" />
                </th>
              )}
              <th className="py-1.5 pr-2">Type</th>
              <th className="py-1.5 pr-2">Name</th>
              <th className="hidden py-1.5 pr-2 sm:table-cell">Tower / floor</th>
              <th className="py-1.5 pr-2 text-right">Snags</th>
              {canEdit && <th className="py-1.5" />}
            </tr>
          </thead>
          <tbody>
            {rows.map((l) =>
              editingId === l.id ? (
                <tr key={l.id} className="border-t border-border-subtle bg-surface">
                  {canEdit && <td className="py-1.5 pr-2" />}
                  <td className="py-1.5 pr-2">
                    <select className={input} value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value })}>
                      <option value="building">Tower</option>
                      <option value="floor">Floor</option>
                      {workfronts.map((w) => (
                        <option key={w.key} value={w.key}>
                          {w.name}
                        </option>
                      ))}
                      {!workfronts.some((w) => w.key === draft.type) && !['building', 'floor'].includes(draft.type) && (
                        <option value={draft.type}>{typeName(draft.type)}</option>
                      )}
                    </select>
                  </td>
                  <td className="py-1.5 pr-2">
                    <input className={`${input} w-full`} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                    <select
                      className={`${input} mt-1 w-full sm:hidden`}
                      value={draft.parentId}
                      onChange={(e) => setDraft({ ...draft, parentId: e.target.value })}
                    >
                      <option value="">No parent</option>
                      {parentOptions
                        .filter((p) => p.id !== l.id)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {parentLabel(p)}
                          </option>
                        ))}
                    </select>
                  </td>
                  <td className="hidden py-1.5 pr-2 sm:table-cell">
                    <select className={input} value={draft.parentId} onChange={(e) => setDraft({ ...draft, parentId: e.target.value })}>
                      <option value="">No parent</option>
                      {parentOptions
                        .filter((p) => p.id !== l.id)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {parentLabel(p)}
                          </option>
                        ))}
                    </select>
                  </td>
                  <td className="py-1.5 pr-2 text-right text-ink-caption">{snagCounts[l.id] || 0}</td>
                  <td className="whitespace-nowrap py-1.5 text-right">
                    <button
                      type="button"
                      disabled={busyId === l.id || !draft.name.trim()}
                      onClick={() => void save(l)}
                      className="rounded-lg bg-primary px-2.5 py-1 text-xs font-medium text-white disabled:opacity-50"
                    >
                      Save
                    </button>
                    <button type="button" onClick={() => setEditingId(null)} className="ml-1 rounded-lg px-2.5 py-1 text-xs text-ink-secondary">
                      Cancel
                    </button>
                  </td>
                </tr>
              ) : (
                <tr key={l.id} className={`border-t border-border-subtle ${selected.has(l.id) ? 'bg-rose-50/60 dark:bg-rose-950/20' : ''}`}>
                  {canEdit && (
                    <td className="py-1.5 pr-2">
                      <input type="checkbox" aria-label={`Select ${l.name}`} checked={selected.has(l.id)} onChange={() => toggleOne(l.id)} className="h-4 w-4" />
                    </td>
                  )}
                  <td className="py-1.5 pr-2">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase dark:bg-slate-800">{typeName(l.type)}</span>
                  </td>
                  <td className="py-1.5 pr-2 font-medium text-ink-primary">
                    {l.name}
                    {l.path && <span className="block text-xs font-normal text-ink-caption sm:hidden">{l.path}</span>}
                  </td>
                  <td className="hidden py-1.5 pr-2 text-ink-secondary sm:table-cell">{l.path || '—'}</td>
                  <td className="py-1.5 pr-2 text-right text-ink-secondary">{l.type === 'building' || l.type === 'floor' ? '' : snagCounts[l.id] || 0}</td>
                  {canEdit && (
                    <td className="whitespace-nowrap py-1.5 text-right">
                      <button type="button" onClick={() => startEdit(l)} className="rounded-lg px-2.5 py-1 text-xs font-medium text-primary">
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busyId === l.id}
                        onClick={() => void remove(l)}
                        className="rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 disabled:opacity-50"
                      >
                        Remove
                      </button>
                    </td>
                  )}
                </tr>
              ),
            )}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="py-4 text-center text-xs text-ink-caption">
                  No locations yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      </>
      )}
    </div>
  );
};

export default SnagLocationList;
