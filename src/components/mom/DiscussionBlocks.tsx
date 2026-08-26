import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import ModernCalendar from '../shared/ModernCalendar';
import SearchableUserSelect from '../SearchableUserSelect';

interface User {
  id: string;
  name: string;
  email: string;
}

export interface AgendaItem {
  id?: string;
  itemNumber: number | string;
  displayNumber?: string;
  title: string;
  description: string;
  category: 'discussion' | 'decision' | 'action_item' | 'information';
  parentAgendaItemId?: string;
  parentItemNumber?: string;
  assignedToId?: string;
  reportToId?: string;
  dueDate?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  decision?: string;
  decisionMakerId?: string;
  decisionDate?: string;
  followUpRequired: boolean;
  followUpDate?: string;
  taskId?: string;
  isCarriedForward?: boolean;
  carriedFromAgendaItemId?: string;
  carriedFromDocumentId?: string;
}

interface Props {
  items: AgendaItem[];
  onItemsChange: (items: AgendaItem[]) => void;
  users: User[];
}

type Readiness =
  | { state: 'ready'; label: string; tone: 'green' }
  | { state: 'missing_assignee'; label: string; tone: 'amber' }
  | { state: 'missing_due_date'; label: string; tone: 'amber' }
  | { state: 'missing_approver'; label: string; tone: 'amber' }
  | { state: 'task_created'; label: string; tone: 'indigo' };

const computeReadiness = (item: AgendaItem): Readiness => {
  if (item.taskId) return { state: 'task_created', label: 'Task Created', tone: 'indigo' };
  if (!item.assignedToId) return { state: 'missing_assignee', label: 'Missing Assignee', tone: 'amber' };
  if (!item.dueDate) return { state: 'missing_due_date', label: 'Missing Due Date', tone: 'amber' };
  if (!item.reportToId) return { state: 'missing_approver', label: 'Missing Approver', tone: 'amber' };
  return { state: 'ready', label: 'Ready for Task', tone: 'green' };
};

const toneClasses: Record<string, string> = {
  green:
    'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300 border border-green-200/60 dark:border-green-800/40',
  amber:
    'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/40',
  indigo:
    'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/40',
};

const parseDateValue = (value: string | null | undefined) => {
  if (!value) return null;
  if (value.match(/^\d{4}-\d{2}-\d{2}$/)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d, 0, 0, 0, 0);
  }
  if (value.includes('T')) {
    const [y, m, d] = value.split('T')[0].split('-').map(Number);
    return new Date(y, m - 1, d, 0, 0, 0, 0);
  }
  const dt = new Date(value);
  if (isNaN(dt.getTime())) return null;
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 0, 0, 0, 0);
};

const BLOCK_CATEGORIES: Array<{ value: AgendaItem['category']; label: string }> = [
  { value: 'discussion', label: 'Discussion' },
  { value: 'decision', label: 'Decision' },
  { value: 'information', label: 'Information' },
];

export default function DiscussionBlocks({ items, onItemsChange, users }: Props) {
  const navigate = useNavigate();
  const [openMore, setOpenMore] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const [draftBlock, setDraftBlock] = useState<Partial<AgendaItem>>({ category: 'discussion', followUpRequired: false });
  const [actionDrafts, setActionDrafts] = useState<Map<string, Partial<AgendaItem>>>(new Map());

  // Stable identity for list updates — prefer DB id so new local items don't collide
  // with saved actions that share the same displayNumber (e.g. "1.1" vs itemNumber 101).
  const itemKey = (it: AgendaItem) => (it.id ? `id:${it.id}` : `n:${String(it.itemNumber)}`);

  // Discussion blocks = parent agenda items (not action_items, no parent)
  const blocks = items.filter((it) => it.category !== 'action_item' && !it.parentAgendaItemId);

  // Group action items by parent (id or itemNumber)
  const actionsByParent = new Map<string, AgendaItem[]>();
  const idToNumber = new Map<string, string | number>();
  blocks.forEach((b) => b.id && idToNumber.set(b.id, b.itemNumber));
  items
    .filter((it) => it.category === 'action_item' || it.parentAgendaItemId)
    .forEach((it) => {
      const keys: string[] = [];
      if (it.parentAgendaItemId) keys.push(it.parentAgendaItemId);
      if (it.parentItemNumber !== undefined && it.parentItemNumber !== null) keys.push(String(it.parentItemNumber));
      if (it.parentAgendaItemId && idToNumber.has(it.parentAgendaItemId)) {
        keys.push(String(idToNumber.get(it.parentAgendaItemId)));
      }
      keys.forEach((k) => {
        if (!actionsByParent.has(k)) actionsByParent.set(k, []);
        const list = actionsByParent.get(k)!;
        if (!list.some((x) => itemKey(x) === itemKey(it))) list.push(it);
      });
    });

  const actionsForBlock = (block: AgendaItem): AgendaItem[] => {
    const byId = block.id ? actionsByParent.get(block.id) || [] : [];
    const byNum = actionsByParent.get(String(block.itemNumber)) || [];
    // Merge both — newly added local actions only have parentItemNumber until save,
    // while server-loaded actions are keyed by parentAgendaItemId.
    const merged: AgendaItem[] = [];
    for (const it of [...byId, ...byNum]) {
      if (!merged.some((x) => itemKey(x) === itemKey(it))) merged.push(it);
    }
    return merged;
  };

  const toggleMore = (key: string) => {
    const next = new Set(openMore);
    next.has(key) ? next.delete(key) : next.add(key);
    setOpenMore(next);
  };

  const updateItem = (key: string, field: keyof AgendaItem, value: any) => {
    onItemsChange(items.map((it) => (itemKey(it) === key ? { ...it, [field]: value } : it)));
  };

  const removeItem = (key: string) => {
    const target = items.find((it) => itemKey(it) === key);
    if (!target) return;

    const targetNum = String(target.displayNumber || target.itemNumber);
    const remaining = items.filter((it) => {
      if (itemKey(it) === key) return false;
      // Drop children of a removed discussion block
      if (target.category !== 'action_item' && !target.parentAgendaItemId) {
        if (it.parentAgendaItemId && target.id && it.parentAgendaItemId === target.id) return false;
        if (it.parentItemNumber !== undefined && String(it.parentItemNumber) === String(target.itemNumber)) {
          return false;
        }
        const disp = String(it.displayNumber || it.itemNumber);
        if (disp.startsWith(`${targetNum}.`)) return false;
      }
      return true;
    });

    // Renumber blocks to keep clean 1, 2, 3 sequence
    const remainingBlocks = remaining.filter((it) => it.category !== 'action_item' && !it.parentAgendaItemId);
    const renumbered = remaining.map((it) => {
      if (it.category === 'action_item' || it.parentAgendaItemId) return it;
      const idx = remainingBlocks.findIndex((b) => itemKey(b) === itemKey(it));
      return { ...it, itemNumber: idx + 1, displayNumber: String(idx + 1) };
    });
    onItemsChange(renumbered);
  };

  const addBlock = () => {
    if (!draftBlock.title?.trim()) return;
    const itemNumber = String(blocks.length + 1);
    const newBlock: AgendaItem = {
      itemNumber,
      displayNumber: itemNumber,
      title: draftBlock.title || '',
      description: draftBlock.description || '',
      category: (draftBlock.category as AgendaItem['category']) || 'discussion',
      decision: draftBlock.decision,
      decisionMakerId: draftBlock.decisionMakerId,
      decisionDate: draftBlock.decisionDate,
      followUpRequired: draftBlock.followUpRequired || false,
    };
    onItemsChange([...items, newBlock]);
    setDraftBlock({ category: 'discussion', followUpRequired: false });
    setAdding(false);
  };

  const addAction = (parent: AgendaItem) => {
    const parentItemNumber = String(parent.itemNumber);
    const draft = actionDrafts.get(parentItemNumber);
    if (!draft?.title?.trim()) return;
    const existing = actionsForBlock(parent);
    const subNumber = `${parentItemNumber}.${existing.length + 1}`;
    const newAction: AgendaItem = {
      itemNumber: subNumber,
      displayNumber: subNumber,
      title: draft.title || '',
      description: draft.description || '',
      category: 'action_item',
      parentItemNumber,
      parentAgendaItemId: parent.id,
      assignedToId: draft.assignedToId,
      reportToId: draft.reportToId,
      dueDate: draft.dueDate,
      priority: draft.priority,
      followUpRequired: false,
    };
    onItemsChange([...items, newAction]);
    const next = new Map(actionDrafts);
    next.delete(parentItemNumber);
    setActionDrafts(next);
  };

  return (
    <div className="space-y-4">
      {blocks.length === 0 && !adding && (
        <div className="rounded-lg border border-dashed border-slate-300 px-6 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          No discussion blocks yet. Add the first topic to begin.
        </div>
      )}

      {blocks.map((block) => {
        const blockKey = itemKey(block);
        const parentNumKey = String(block.itemNumber);
        const moreOpen = openMore.has(blockKey);
        const actions = actionsForBlock(block);
        const draft = actionDrafts.get(parentNumKey);

        return (
          <div
            key={blockKey}
            className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800/60"
          >
            <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-700">
              <div className="flex items-start gap-3">
                <span className="mt-1 inline-flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                  {block.itemNumber}
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-start gap-2">
                    <input
                      type="text"
                      value={block.title}
                      onChange={(e) => updateItem(blockKey, 'title', e.target.value)}
                      placeholder="Topic title"
                      className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    />
                    <select
                      value={block.category}
                      onChange={(e) => updateItem(blockKey, 'category', e.target.value)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {BLOCK_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    {block.isCarriedForward && (
                      <span className="rounded-full bg-cyan-100 px-2 py-1 text-[11px] font-medium text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300">
                        Carried Forward
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeItem(blockKey)}
                      className="rounded-md p-2 text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
                      aria-label="Remove block"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                  <textarea
                    value={block.description || ''}
                    onChange={(e) => updateItem(blockKey, 'description', e.target.value)}
                    rows={2}
                    placeholder="Discussion notes / context (optional)"
                    className="w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                  />
                  {block.category === 'decision' && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        value={block.decision || ''}
                        onChange={(e) => updateItem(blockKey, 'decision', e.target.value)}
                        placeholder="Decision taken"
                        className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 sm:col-span-3"
                      />
                      <SearchableUserSelect
                        users={users}
                        value={block.decisionMakerId || null}
                        onChange={(uid) => updateItem(blockKey, 'decisionMakerId', uid || undefined)}
                        placeholder="Decision maker"
                        className="text-sm"
                      />
                      <ModernCalendar
                        value={parseDateValue(block.decisionDate)}
                        onChange={(d) =>
                          updateItem(blockKey, 'decisionDate', d ? format(d, 'yyyy-MM-dd') : undefined)
                        }
                        placeholder="Decision date"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Action items area */}
            <div className="px-4 py-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Action Items {actions.length > 0 && <span className="ml-1 text-slate-400">({actions.length})</span>}
                </p>
              </div>
              {actions.length > 0 && (
                <div className="space-y-2">
                  {actions.map((ai) => {
                    const r = computeReadiness(ai);
                    const aiKey = itemKey(ai);
                    const aiMoreOpen = openMore.has(`a:${aiKey}`);
                    return (
                      <div
                        key={aiKey}
                        className="rounded-lg border border-slate-200 bg-slate-50/40 p-3 dark:border-slate-700 dark:bg-slate-800/40"
                      >
                        <div className="flex flex-wrap items-start gap-2">
                          <span className="mt-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                            {ai.displayNumber || ai.itemNumber}
                          </span>
                          <input
                            type="text"
                            value={ai.title}
                            onChange={(e) => updateItem(aiKey, 'title', e.target.value)}
                            placeholder="Action title"
                            className="min-w-[200px] flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                          />
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium ${toneClasses[r.tone]}`}
                            title="Task creation readiness"
                          >
                            {r.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeItem(aiKey)}
                            className="rounded-md p-1.5 text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
                            aria-label="Remove action"
                          >
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                        <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-3">
                          <SearchableUserSelect
                            users={users}
                            value={ai.assignedToId || null}
                            onChange={(uid) => updateItem(aiKey, 'assignedToId', uid || undefined)}
                            placeholder="Assignee *"
                            className="text-xs"
                          />
                          <ModernCalendar
                            value={parseDateValue(ai.dueDate)}
                            onChange={(d) =>
                              updateItem(aiKey, 'dueDate', d ? format(d, 'yyyy-MM-dd') : undefined)
                            }
                            placeholder="Due date *"
                          />
                          <SearchableUserSelect
                            users={users}
                            value={ai.reportToId || null}
                            onChange={(uid) => updateItem(aiKey, 'reportToId', uid || undefined)}
                            placeholder="Approver (Report To) *"
                            className="text-xs"
                          />
                        </div>
                        <div className="mt-2 flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => toggleMore(`a:${aiKey}`)}
                            className="text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                          >
                            {aiMoreOpen ? '− Hide options' : '+ More options'}
                          </button>
                          {ai.taskId && (
                            <button
                              type="button"
                              onClick={() => navigate(`/tasks/${ai.taskId}`)}
                              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                            >
                              View linked task →
                            </button>
                          )}
                          {ai.isCarriedForward && (
                            <span className="text-[11px] text-cyan-700 dark:text-cyan-300">Carried forward</span>
                          )}
                        </div>
                        {aiMoreOpen && (
                          <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                            <textarea
                              rows={2}
                              value={ai.description || ''}
                              onChange={(e) => updateItem(aiKey, 'description', e.target.value)}
                              placeholder="Notes (optional)"
                              className="w-full resize-y rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                            />
                            <select
                              value={ai.priority || ''}
                              onChange={(e) => updateItem(aiKey, 'priority', e.target.value || undefined)}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                            >
                              <option value="">Priority (optional)</option>
                              <option value="low">Low</option>
                              <option value="medium">Medium</option>
                              <option value="high">High</option>
                              <option value="urgent">Urgent</option>
                            </select>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Add action draft */}
              {draft ? (
                <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 dark:border-indigo-800/40 dark:bg-indigo-900/10">
                  <input
                    type="text"
                    value={draft.title || ''}
                    onChange={(e) => {
                      const n = new Map(actionDrafts);
                      n.set(parentNumKey, { ...draft, title: e.target.value });
                      setActionDrafts(n);
                    }}
                    placeholder="Action title"
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-3">
                    <SearchableUserSelect
                      users={users}
                      value={draft.assignedToId || null}
                      onChange={(uid) => {
                        const n = new Map(actionDrafts);
                        n.set(parentNumKey, { ...draft, assignedToId: uid || undefined });
                        setActionDrafts(n);
                      }}
                      placeholder="Assignee *"
                      className="text-xs"
                    />
                    <ModernCalendar
                      value={parseDateValue(draft.dueDate)}
                      onChange={(d) => {
                        const n = new Map(actionDrafts);
                        n.set(parentNumKey, { ...draft, dueDate: d ? format(d, 'yyyy-MM-dd') : undefined });
                        setActionDrafts(n);
                      }}
                      placeholder="Due date *"
                    />
                    <SearchableUserSelect
                      users={users}
                      value={draft.reportToId || null}
                      onChange={(uid) => {
                        const n = new Map(actionDrafts);
                        n.set(parentNumKey, { ...draft, reportToId: uid || undefined });
                        setActionDrafts(n);
                      }}
                      placeholder="Approver (Report To) *"
                      className="text-xs"
                    />
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => addAction(block)}
                      disabled={!draft.title?.trim()}
                      className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Add Action
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const n = new Map(actionDrafts);
                        n.delete(parentNumKey);
                        setActionDrafts(n);
                      }}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const n = new Map(actionDrafts);
                    n.set(parentNumKey, {});
                    setActionDrafts(n);
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 transition hover:text-indigo-700 dark:text-indigo-400"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Add Action Item
                </button>
              )}
            </div>
          </div>
        );
      })}

      {/* Add block CTA / form */}
      {adding ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-700 dark:bg-slate-800/40">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input
              type="text"
              value={draftBlock.title || ''}
              onChange={(e) => setDraftBlock({ ...draftBlock, title: e.target.value })}
              placeholder="Topic title *"
              className="md:col-span-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
            <select
              value={draftBlock.category || 'discussion'}
              onChange={(e) => setDraftBlock({ ...draftBlock, category: e.target.value as AgendaItem['category'] })}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            >
              {BLOCK_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <textarea
              rows={2}
              value={draftBlock.description || ''}
              onChange={(e) => setDraftBlock({ ...draftBlock, description: e.target.value })}
              placeholder="Notes / context (optional)"
              className="md:col-span-3 w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={addBlock}
              disabled={!draftBlock.title?.trim()}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Add Discussion Block
            </button>
            <button
              type="button"
              onClick={() => {
                setAdding(false);
                setDraftBlock({ category: 'discussion', followUpRequired: false });
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 transition hover:text-indigo-700 dark:text-indigo-400"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add Discussion Block
        </button>
      )}
    </div>
  );
}
