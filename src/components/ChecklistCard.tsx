import { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import SearchableUserSelect from './SearchableUserSelect';

interface ChecklistItem {
  id: string;
  title: string;
  completed: boolean;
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
  hasBeenForwarded?: boolean; // true if task has been forwarded
  onItemsChange?: () => void; // Callback when checklist items change
}

const ChecklistCard = ({ taskId, canEdit, users, hasBeenForwarded = false }: ChecklistCardProps) => {
  const { user } = useAuth();
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemAssigneeId, setNewItemAssigneeId] = useState('');
  const [addingItem, setAddingItem] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    fetchChecklistItems();
  }, [taskId]);

  const fetchChecklistItems = async () => {
    try {
      const response = await api.get(`/tasks/${taskId}/checklist`);
      setItems(response.data || []);
    } catch (error) {
      console.error('Failed to fetch checklist items:', error);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = async () => {
    if (!newItemTitle.trim() || addingItem) return;

    setAddingItem(true);
    try {
      const response = await api.post(`/tasks/${taskId}/checklist`, {
        title: newItemTitle.trim(),
        assigneeId: newItemAssigneeId || null,
      });
      setItems([...items, response.data]);
      setNewItemTitle('');
      setNewItemAssigneeId('');
      setShowAddForm(false); // Hide form after adding
      onItemsChange?.(); // Notify parent component
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to add checklist item');
    } finally {
      setAddingItem(false);
    }
  };

  const handleToggleComplete = async (item: ChecklistItem) => {
    // Allow update if user is assignee, creator, or has canEdit permission
    // This allows checklist updates even for rejected tasks
    const canUpdate = canEdit || item.assigneeId === user?.id || item.userId === user?.id;
    if (!canUpdate) return;

    try {
      const response = await api.patch(`/tasks/${taskId}/checklist/${item.id}`, {
        completed: !item.completed,
      });
      setItems(items.map(i => i.id === item.id ? response.data : i));
      onItemsChange?.(); // Notify parent component
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to update checklist item');
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    const item = items.find(i => i.id === itemId);
    if (!item) return;

    // Check: Only creator can delete, and only before forwarding
    const isCreator = item.userId === user?.id;
    const canDelete = isCreator && !hasBeenForwarded;

    if (!canDelete) {
      if (hasBeenForwarded) {
        alert('Cannot delete checklist item: Task has been forwarded');
      } else if (!isCreator) {
        alert('Only the creator can delete checklist items');
      }
      return;
    }

    if (!confirm('Are you sure you want to delete this checklist item?')) return;

    try {
      await api.delete(`/tasks/${taskId}/checklist/${itemId}`);
      setItems(items.filter(i => i.id !== itemId));
      onItemsChange?.(); // Notify parent component
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to delete checklist item');
    }
  };

  const handleStartEdit = (item: ChecklistItem) => {
    setEditingId(item.id);
    setEditingTitle(item.title);
  };

  const handleSaveEdit = async (itemId: string) => {
    if (!editingTitle.trim()) return;

    try {
      const response = await api.patch(`/tasks/${taskId}/checklist/${itemId}`, {
        title: editingTitle.trim(),
      });
      setItems(items.map(i => i.id === itemId ? response.data : i));
      setEditingId(null);
      setEditingTitle('');
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to update checklist item');
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingTitle('');
  };

  const completedCount = items.filter(i => i.completed).length;
  const totalCount = items.length;
  const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="px-3 py-2 sm:px-6 sm:py-4">
          <div className="text-sm text-slate-500">Loading checklist...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <header className="flex items-center justify-between border-b border-slate-100 px-3 py-2 sm:px-6 sm:py-4 dark:border-slate-700">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100">
            Checklist
          </h2>
          {totalCount > 0 && (
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {completedCount} of {totalCount} completed
            </p>
          )}
        </div>
      </header>

      <div className="px-3 py-2 sm:px-6 sm:py-4">
        {/* Progress Bar */}
        {totalCount > 0 && (
          <div className="mb-4">
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className="h-2 rounded-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Checklist Items - Simplified Single Line with Assignee */}
        <div className="space-y-1.5 mb-4">
          {items.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-4">
              No checklist items yet. Add one below to get started.
            </p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className={`group flex items-center gap-2 rounded px-2 py-1.5 transition ${
                  item.completed
                    ? 'bg-slate-50 dark:bg-slate-900/50'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-900/50'
                }`}
              >
                {/* Checkbox */}
                <input
                  type="checkbox"
                  checked={item.completed}
                  onChange={() => handleToggleComplete(item)}
                  disabled={!(canEdit || item.assigneeId === user?.id || item.userId === user?.id)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                />
                
                {/* Title - Single Line */}
                {editingId === item.id ? (
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      type="text"
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      className="flex-1 rounded border border-slate-300 px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveEdit(item.id);
                        if (e.key === 'Escape') handleCancelEdit();
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(item.id)}
                      className="rounded px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <>
                    <span
                      className={`flex-1 text-sm ${
                        item.completed
                          ? 'line-through text-slate-500 dark:text-slate-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {item.title}
                    </span>

                    {/* Assignee Badge - Compact */}
                    {item.assignee && (
                      <span className="text-xs px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                        {item.assignee.name}
                      </span>
                    )}

                    {/* Actions - Only show on hover */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleStartEdit(item)}
                          className="p-1 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                          title="Edit"
                        >
                          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                      )}
                      {/* Only show delete if user is creator AND task hasn't been forwarded */}
                      {item.userId === user?.id && !hasBeenForwarded && (
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          className="p-1 text-xs text-rose-400 hover:text-rose-600"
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
            ))
          )}
        </div>

        {/* Add New Item - Simple Toggle */}
        {canEdit && (
          <>
            {!showAddForm ? (
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-600 transition hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-600 dark:border-slate-600 dark:text-slate-400 dark:hover:border-indigo-400 dark:hover:bg-indigo-900/20"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add item
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-lg border border-slate-300 p-2 dark:border-slate-600">
                <input
                  type="text"
                  value={newItemTitle}
                  onChange={(e) => setNewItemTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newItemTitle.trim()) {
                      handleAddItem();
                    }
                    if (e.key === 'Escape') {
                      setShowAddForm(false);
                      setNewItemTitle('');
                      setNewItemAssigneeId('');
                    }
                  }}
                  placeholder="Add checklist item..."
                  className="flex-1 rounded border border-slate-300 px-2 py-1.5 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  autoFocus
                />
                <div className="w-40">
                  <SearchableUserSelect
                    users={users}
                    value={newItemAssigneeId || null}
                    onChange={(userId) => setNewItemAssigneeId(userId || '')}
                    placeholder="Assign (optional)"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddItem}
                  disabled={!newItemTitle.trim() || addingItem}
                  className="rounded bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {addingItem ? '...' : 'Add'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    setNewItemTitle('');
                    setNewItemAssigneeId('');
                  }}
                  className="rounded px-2 py-1.5 text-sm text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  title="Cancel"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ChecklistCard;


