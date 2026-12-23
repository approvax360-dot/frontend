import { useMemo, useState } from 'react';
import api from '../../services/api';
import { confirmDelete } from '../../components/Common/confirmDelete';
import { ENTITY_TYPES } from './SnagHeatMap';

export type SnagWorkfront = {
  id: string;
  key: string;
  name: string;
  aliases: string[];
  sortOrder: number;
  locationCount?: number;
};

type Location = { id: string; type: string };

const SnagWorkfrontManager = ({
  projectId,
  workfronts,
  locations,
  canEdit,
  onChanged,
}: {
  projectId: string;
  workfronts: SnagWorkfront[];
  locations: Location[];
  canEdit: boolean;
  onChanged: () => Promise<void> | void;
}) => {
  const [newName, setNewName] = useState('');
  const [newAliases, setNewAliases] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftAliases, setDraftAliases] = useState('');
  const [linkTarget, setLinkTarget] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of locations) map.set(l.type, (map.get(l.type) || 0) + 1);
    return map;
  }, [locations]);

  const unlinked = useMemo(
    () =>
      [...counts.entries()]
        .filter(([type]) => type !== 'building' && type !== 'floor' && !workfronts.some((w) => w.key === type))
        .map(([type, count]) => ({ type, count, label: ENTITY_TYPES.find((t) => t.key === type)?.label || type })),
    [counts, workfronts],
  );

  const call = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      await onChanged();
      return true;
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Something went wrong');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const names = newName.split(/\n|;/).map((n) => n.trim()).filter(Boolean);
    if (!names.length) return;
    const ok = await call(() => api.post(`/snag/projects/${projectId}/workfronts`, { names, aliases: names.length === 1 ? newAliases : '' }));
    if (ok) {
      setNewName('');
      setNewAliases('');
    }
  };

  const save = async (w: SnagWorkfront) => {
    const ok = await call(() => api.put(`/snag/projects/${projectId}/workfronts/${w.id}`, { name: draftName, aliases: draftAliases }));
    if (ok) setEditingId(null);
  };

  const remove = async (w: SnagWorkfront) => {
    const confirmed = await confirmDelete({ title: 'Remove workfront', itemName: w.name, actionLabel: 'Remove' });
    if (!confirmed) return;
    await call(() => api.delete(`/snag/projects/${projectId}/workfronts/${w.id}`));
  };

  const link = async (type: string, count: number) => {
    const target = workfronts.find((w) => w.id === linkTarget[type]);
    if (!target) return;
    if (!window.confirm(`Move ${count} location(s) of type "${type}" into workfront "${target.name}"?`)) return;
    await call(() => api.post(`/snag/projects/${projectId}/workfronts/${target.id}/adopt`, { type }));
  };

  const input = 'rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm';

  return (
    <div>
      <p className="text-xs text-ink-caption">e.g. Office, C-Lobby, Refuge floor, Podium. The sheet's Workfront column must match one of these.</p>

      {canEdit && (
        <form onSubmit={add} className="mt-3 grid gap-2">
          <input
            className={`${input} w-full`}
            placeholder="Workfront name (use ; to add several)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <input
            className={`${input} w-full`}
            placeholder="Other names in sheets (optional, comma separated)"
            value={newAliases}
            onChange={(e) => setNewAliases(e.target.value)}
          />
          <button type="submit" disabled={busy || !newName.trim()} className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white disabled:opacity-50">
            Add workfront
          </button>
        </form>
      )}

      {error && <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

      <div className="mt-3 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-ink-caption">
          <tr>
            <th className="py-1.5 pr-2">Workfront</th>
            <th className="hidden py-1.5 pr-2 sm:table-cell">Also accepted in sheets</th>
            <th className="py-1.5 pr-2 text-right">Locations</th>
            {canEdit && <th className="py-1.5" />}
          </tr>
        </thead>
        <tbody>
          {workfronts.map((w) =>
            editingId === w.id ? (
              <tr key={w.id} className="border-t border-border-subtle bg-surface">
                <td className="py-1.5 pr-2">
                  <input className={`${input} w-full py-1`} value={draftName} onChange={(e) => setDraftName(e.target.value)} />
                  <input
                    className={`${input} mt-1 w-full py-1 sm:hidden`}
                    value={draftAliases}
                    onChange={(e) => setDraftAliases(e.target.value)}
                    placeholder="Other names, comma separated"
                  />
                </td>
                <td className="hidden py-1.5 pr-2 sm:table-cell">
                  <input className={`${input} w-full py-1`} value={draftAliases} onChange={(e) => setDraftAliases(e.target.value)} placeholder="Comma separated" />
                </td>
                <td className="py-1.5 pr-2 text-right text-ink-caption">{counts.get(w.key) || 0}</td>
                <td className="whitespace-nowrap py-1.5 text-right">
                  <button
                    type="button"
                    disabled={busy || !draftName.trim()}
                    onClick={() => void save(w)}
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
              <tr key={w.id} className="border-t border-border-subtle">
                <td className="py-1.5 pr-2 font-medium text-ink-primary">
                  {w.name}
                  {w.aliases.length > 0 && <span className="block text-xs font-normal text-ink-caption sm:hidden">Also: {w.aliases.join(', ')}</span>}
                </td>
                <td className="hidden py-1.5 pr-2 text-ink-secondary sm:table-cell">{w.aliases.join(', ') || '—'}</td>
                <td className="py-1.5 pr-2 text-right text-ink-secondary">{counts.get(w.key) || 0}</td>
                {canEdit && (
                  <td className="whitespace-nowrap py-1.5 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(w.id);
                        setDraftName(w.name);
                        setDraftAliases(w.aliases.join(', '));
                      }}
                      className="rounded-lg px-2.5 py-1 text-xs font-medium text-primary"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void remove(w)}
                      className="rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  </td>
                )}
              </tr>
            ),
          )}
          {workfronts.length === 0 && (
            <tr>
              <td colSpan={4} className="py-4 text-center text-xs text-ink-caption">
                No workfronts yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      </div>

      {canEdit && unlinked.length > 0 && workfronts.length > 0 && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <p className="font-medium">Locations added before workfronts were set up</p>
          {unlinked.map((u) => (
            <div key={u.type} className="mt-2 flex flex-wrap items-center gap-2">
              <span>
                {u.label}: {u.count} location(s) →
              </span>
              <select
                className="rounded border border-amber-300 bg-white px-2 py-1 text-xs text-ink-primary dark:bg-surface"
                value={linkTarget[u.type] || ''}
                onChange={(e) => setLinkTarget({ ...linkTarget, [u.type]: e.target.value })}
              >
                <option value="">Pick workfront…</option>
                {workfronts.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy || !linkTarget[u.type]}
                onClick={() => void link(u.type, u.count)}
                className="rounded bg-amber-600 px-2 py-1 font-medium text-white disabled:opacity-50"
              >
                Move
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SnagWorkfrontManager;
