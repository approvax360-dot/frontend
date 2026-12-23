import { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import SearchableUserSelect from './SearchableUserSelect';
import { format } from 'date-fns';
import { confirmDelete } from './Common/confirmDelete';

interface ChecklistItem {
  id: string;
  title: string;
  description?: string | null;
  completed: boolean;
  completedAt?: string | null;
  completedBy?: { id: string; name: string; email: string } | null;
  userId: string;
  user: { id: string; name: string; email: string };
  assigneeId?: string | null;
  assignee?: { id: string; name: string; email: string } | null;
  createdAt: string;
  updatedAt: string;
}

interface ChecklistCardProps {
  taskId: string;
  canEdit: boolean;
  users: Array<{ id: string; name: string; email: string }>;
  taskCreatorId?: string;
  hasBeenForwarded?: boolean;
  onItemsChange?: () => void;
}

const formatShortDate = (value?: string | null) => {
  if (!value) return '';
  try {
    const date = new Date(value);
    if (isNaN(date.getTime())) return '';
    return format(date, 'MMM d, HH:mm');
  } catch {
    return '';
  }
};

const ChecklistCard = ({
  taskId,
  canEdit,
  users,
  taskCreatorId,
  hasBeenForwarded = false,
  onItemsChange,
}: ChecklistCardProps) => {
  const { user } = useAuth();
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemAssigneeId, setNewItemAssigneeId] = useState('');
  const [addingItem, setAddingItem] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [editingAssigneeId, setEditingAssigneeId] = useState('');
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [showBulkUpdateModal, setShowBulkUpdateModal] = useState(false);
  const [bulkUpdateDescription, setBulkUpdateDescription] = useState('');
  const [bulkUpdateBusy, setBulkUpdateBusy] = useState(false);
  const [addRowOpen, setAddRowOpen] = useState(false);

  useEffect(() => {
    fetchChecklistItems();
  }, [taskId]);

  const fetchChecklistItems = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/tasks/${taskId}/checklist`);
      setItems(response.data || []);
    } catch (error: any) {
      console.error('[ChecklistCard] Failed to fetch:', error);
      if (error.response?.status === 403) console.warn('[ChecklistCard] Access denied');
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  const notify = async () => {
    if (!onItemsChange) return;
    try { await onItemsChange(); } catch (e) { console.error('onItemsChange error:', e); }
  };

  const handleAddItem = async () => {
    if (!newItemTitle.trim() || addingItem) return;
    setAddingItem(true);
    try {
      const response = await api.post(`/tasks/${taskId}/checklist`, {
        title: newItemTitle.trim(),
        assigneeId: newItemAssigneeId || null,
      });
      if (!response.data?.id) throw new Error('Invalid server response');
      setItems([...items, response.data]);
      setNewItemTitle('');
      setNewItemAssigneeId('');
      await notify();
    } catch (error: any) {
      alert(error.response?.data?.error || error.message || 'Failed to add checklist item');
    } finally {
      setAddingItem(false);
    }
  };

  const handleSelectItem = (itemId: string) => {
    const item = items.find(i => i.id === itemId);
    if (item?.completed) return;
    const next = new Set(selectedItems);
    next.has(itemId) ? next.delete(itemId) : next.add(itemId);
    setSelectedItems(next);
  };

  const handleBulkUpdate = async () => {
    if (bulkUpdateBusy || selectedItems.size === 0) return;
    setBulkUpdateBusy(true);
    try {
      const response = await api.patch(`/tasks/${taskId}/checklist/bulk`, {
        itemIds: Array.from(selectedItems),
        description: bulkUpdateDescription.trim() || null,
        completed: true,
      });
      const updatedMap = new Map<string, ChecklistItem>();
      if (Array.isArray(response.data)) {
        response.data.forEach((item: ChecklistItem) => updatedMap.set(item.id, item));
      }
      setItems(items.map(item =>
        updatedMap.has(item.id) ? { ...updatedMap.get(item.id)!, completed: true } : item
      ));
      setShowBulkUpdateModal(false);
      setBulkUpdateDescription('');
      setTimeout(() => setSelectedItems(new Set()), 500);
      await notify();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to update checklist items');
    } finally {
      setBulkUpdateBusy(false);
    }
  };

  const handleStartEdit = (item: ChecklistItem) => {
    setEditingId(item.id);
    setEditingTitle(item.title);
    setEditingAssigneeId(item.assigneeId || '');
  };

  const handleSaveEdit = async (itemId: string) => {
    if (!editingTitle.trim()) return;
    try {
      const response = await api.patch(`/tasks/${taskId}/checklist/${itemId}`, {
        title: editingTitle.trim(),
        assigneeId: editingAssigneeId || null,
      });
      setItems(items.map(i => i.id === itemId ? response.data : i));
      setEditingId(null);
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to update checklist item');
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    const item = items.find(i => i.id === itemId);
    if (!item) return;
    if (!item.userId || item.userId !== user?.id) { alert('Only the creator can delete checklist items'); return; }
    if (hasBeenForwarded) { alert('Cannot delete: task has been forwarded'); return; }
    if (!(await confirmDelete({ title: 'Delete checklist item', mode: 'hold' }))) return;
    try {
      await api.delete(`/tasks/${taskId}/checklist/${itemId}`);
      setItems(items.filter(i => i.id !== itemId));
      await notify();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to delete checklist item');
    }
  };

  const canUpdateItem = (item: ChecklistItem) =>
    canEdit || item.assigneeId === user?.id || item.userId === user?.id;

  const completedCount = items.filter(i => i.completed).length;
  const totalCount = items.length;
  const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  if (loading) {
    return (
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400 mb-3">Checklist</p>
        <p className="text-sm text-slate-400">Loading...</p>
      </div>
    );
  }

  return (
    <div>
      {/* Section header */}
      <div className="flex items-center justify-between mb-3">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
          Checklist {totalCount > 0 && <span className="font-normal normal-case">({completedCount}/{totalCount})</span>}
        </p>
        {selectedItems.size > 0 && (
          <button
            type="button"
            onClick={() => setShowBulkUpdateModal(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-violet-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-violet-700 transition-colors"
          >
            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            Complete {selectedItems.size} selected
          </button>
        )}
      </div>

      {/* Progress bar */}
      {totalCount > 0 && (
        <div className="mb-3 h-0.5 w-full rounded-full bg-slate-100 dark:bg-slate-800/80">
          <div
            className="h-0.5 rounded-full bg-emerald-500 dark:bg-emerald-600/70 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {/* Checklist rows */}
      <div className="space-y-0.5">
        {items.length === 0 ? (
          <div className="py-2">
            <p className="text-sm text-slate-400 dark:text-slate-500">No checklist yet</p>
            {canEdit && !addRowOpen && (
              <button
                type="button"
                onClick={() => setAddRowOpen(true)}
                className="mt-1 text-sm font-medium text-violet-600 hover:text-violet-800 dark:text-violet-400 dark:hover:text-violet-200 transition"
              >
                + Add first checklist item
              </button>
            )}
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id}>
              {/* Main row */}
              <div
                className={`group flex items-center gap-2.5 rounded-md px-2 py-2 transition-colors ${
                  item.completed
                    ? ''
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                {/* Checkbox / completed indicator */}
                {item.completed ? (
                  <span className="flex-shrink-0 flex h-4 w-4 items-center justify-center rounded border border-emerald-500 bg-emerald-500 text-white">
                    <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </span>
                ) : canUpdateItem(item) ? (
                  <input
                    type="checkbox"
                    checked={selectedItems.has(item.id)}
                    onChange={() => handleSelectItem(item.id)}
                    className="flex-shrink-0 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500 focus:ring-1 cursor-pointer dark:border-slate-600 dark:bg-slate-700"
                    title="Select for bulk complete"
                  />
                ) : (
                  <span className="flex-shrink-0 h-4 w-4 rounded border border-slate-300 dark:border-slate-600" />
                )}

                {/* Title — editable or read-only */}
                {editingId === item.id ? (
                  <div className="flex flex-1 items-center gap-2 min-w-0">
                    <input
                      type="text"
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveEdit(item.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="flex-1 min-w-0 rounded border border-slate-300 px-2 py-1 text-sm focus:border-violet-400 focus:outline-none focus:ring-1 focus:ring-violet-400/30 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                      autoFocus
                    />
                    <div className="w-36 flex-shrink-0">
                      <SearchableUserSelect
                        users={users}
                        value={editingAssigneeId || null}
                        onChange={(uid) => setEditingAssigneeId(uid || '')}
                        placeholder="Assign"
                      />
                    </div>
                    <button type="button" onClick={() => handleSaveEdit(item.id)} className="text-xs font-medium text-violet-600 hover:text-violet-800 dark:text-violet-400 transition">Save</button>
                    <button type="button" onClick={() => setEditingId(null)} className="text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 transition">Cancel</button>
                  </div>
                ) : (
                  <>
                    <span className={`flex-1 min-w-0 text-sm leading-snug ${
                      item.completed
                        ? 'text-slate-500 dark:text-slate-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}>
                      {item.title}
                    </span>

                    {/* Assignee badge */}
                    {item.assignee && (
                      <span className="flex-shrink-0 text-[11px] font-normal text-slate-400 dark:text-slate-500 truncate max-w-[80px]">
                        {item.assignee.name.split(' ')[0]}
                      </span>
                    )}

                    {/* Timestamp */}
                    <span className="flex-shrink-0 text-[11px] text-slate-400 dark:text-slate-500 hidden sm:block">
                      {item.completed && item.completedAt
                        ? formatShortDate(item.completedAt)
                        : formatShortDate(item.updatedAt)}
                    </span>

                    {/* History toggle */}
                    <button
                      type="button"
                      onClick={() => setExpandedHistoryId(expandedHistoryId === item.id ? null : item.id)}
                      className="flex-shrink-0 opacity-0 group-hover:opacity-100 p-1 rounded text-[11px] text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 dark:hover:text-slate-300 transition-all"
                      title="View history"
                    >
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </button>

                    {/* Overflow menu — edit / delete */}
                    <div className="flex-shrink-0 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-all">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleStartEdit(item)}
                          className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 dark:hover:text-slate-300 transition"
                          title="Edit"
                        >
                          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                      )}
                      {item.userId === user?.id && !hasBeenForwarded && (
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          className="p-1 rounded text-slate-300 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition"
                          title="Delete"
                        >
                          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Per-item history drawer */}
              {expandedHistoryId === item.id && (
                <div className="ml-6 mb-1 rounded-md border-l-2 border-slate-100 dark:border-slate-800 pl-3 py-2 space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 mb-1.5">History</p>
                  <div className="space-y-1">
                    <div className="flex items-start gap-2">
                      <span className="flex-shrink-0 mt-1 h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-600" />
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Created by <span className="font-medium text-slate-700 dark:text-slate-300">{item.user.name}</span>
                        {item.createdAt && <span className="ml-1 text-slate-400">{formatShortDate(item.createdAt)}</span>}
                      </p>
                    </div>
                    {item.assignee && (
                      <div className="flex items-start gap-2">
                        <span className="flex-shrink-0 mt-1 h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-600" />
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Assigned to <span className="font-medium text-slate-700 dark:text-slate-300">{item.assignee.name}</span>
                        </p>
                      </div>
                    )}
                    {item.description && (
                      <div className="flex items-start gap-2">
                        <span className="flex-shrink-0 mt-1 h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-600" />
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 break-words">
                          Note: {item.description}
                        </p>
                      </div>
                    )}
                    {item.completed && (
                      <div className="flex items-start gap-2">
                        <span className="flex-shrink-0 mt-1 h-1 w-1 rounded-full bg-emerald-400" />
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Completed{item.completedBy ? <> by <span className="font-medium text-slate-700 dark:text-slate-300">{item.completedBy.name}</span></> : ''}
                          {item.completedAt && <span className="ml-1 text-slate-400">{formatShortDate(item.completedAt)}</span>}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add item row */}
      {canEdit && (
        <div className="mt-2">
          {addRowOpen ? (
            <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50/50 px-2 py-2 dark:border-slate-700/50 dark:bg-slate-800/30">
              <svg className="h-3.5 w-3.5 flex-shrink-0 text-slate-400 dark:text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <input
                type="text"
                value={newItemTitle}
                onChange={(e) => setNewItemTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newItemTitle.trim()) handleAddItem();
                  if (e.key === 'Escape') { setAddRowOpen(false); setNewItemTitle(''); setNewItemAssigneeId(''); }
                }}
                placeholder="Add checklist item..."
                className="flex-1 min-w-0 bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none dark:text-slate-300 dark:placeholder:text-slate-500"
                autoFocus
              />
              <div className="w-32 flex-shrink-0">
                <SearchableUserSelect
                  users={users}
                  value={newItemAssigneeId || null}
                  onChange={(uid) => setNewItemAssigneeId(uid || '')}
                  placeholder="Assign"
                />
              </div>
              <button
                type="button"
                onClick={handleAddItem}
                disabled={!newItemTitle.trim() || addingItem}
                className="flex-shrink-0 rounded bg-violet-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50 transition"
              >
                {addingItem ? '...' : 'Add'}
              </button>
              <button
                type="button"
                onClick={() => { setAddRowOpen(false); setNewItemTitle(''); setNewItemAssigneeId(''); }}
                className="flex-shrink-0 text-xs text-slate-400 hover:text-slate-600 transition"
              >
                Cancel
              </button>
            </div>
          ) : items.length > 0 ? (
            <button
              type="button"
              onClick={() => setAddRowOpen(true)}
              className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition py-1"
            >
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add item
            </button>
          ) : null}
        </div>
      )}

      {/* Bulk Update Modal */}
      {showBulkUpdateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Complete {selectedItems.size} item{selectedItems.size === 1 ? '' : 's'}
              </h3>
              <button
                type="button"
                onClick={() => { setShowBulkUpdateModal(false); setBulkUpdateDescription(''); }}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700 transition"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Selected items preview */}
            <div className="mb-4 max-h-36 overflow-y-auto rounded-lg bg-slate-50 dark:bg-slate-900/50 px-3 py-2 space-y-1">
              {Array.from(selectedItems).map(itemId => {
                const item = items.find(i => i.id === itemId);
                return item ? (
                  <p key={itemId} className="text-sm text-slate-700 dark:text-slate-300 flex items-center gap-2">
                    <svg className="h-3.5 w-3.5 text-violet-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4" />
                    </svg>
                    {item.title}
                  </p>
                ) : null;
              })}
            </div>

            {/* Notes field */}
            <div className="mb-4">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Completion notes <span className="text-slate-400">(optional)</span>
              </label>
              <textarea
                value={bulkUpdateDescription}
                onChange={(e) => setBulkUpdateDescription(e.target.value)}
                rows={3}
                placeholder="Add notes or completion details for all selected items..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 transition resize-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
              <button
                type="button"
                onClick={handleBulkUpdate}
                disabled={bulkUpdateBusy}
                className="flex-1 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition"
              >
                {bulkUpdateBusy ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Completing...
                  </span>
                ) : `Complete & Acknowledge (${selectedItems.size})`}
              </button>
              <button
                type="button"
                onClick={() => { setShowBulkUpdateModal(false); setBulkUpdateDescription(''); }}
                disabled={bulkUpdateBusy}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChecklistCard;
