import { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import SearchableUserSelect from './SearchableUserSelect';
import { format } from 'date-fns';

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
  hasBeenForwarded?: boolean; // true if task has been forwarded
  onItemsChange?: () => void; // Callback when checklist items change
}

const ChecklistCard = ({ taskId, canEdit, users, taskCreatorId, hasBeenForwarded = false, onItemsChange }: ChecklistCardProps) => {
  const { user } = useAuth();
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemAssigneeId, setNewItemAssigneeId] = useState('');
  const [addingItem, setAddingItem] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [editingAssigneeId, setEditingAssigneeId] = useState('');
  // Bulk update state
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [showBulkUpdateModal, setShowBulkUpdateModal] = useState(false);
  const [bulkUpdateDescription, setBulkUpdateDescription] = useState('');
  const [bulkUpdateBusy, setBulkUpdateBusy] = useState(false);

  useEffect(() => {
    fetchChecklistItems();
  }, [taskId]);

  const fetchChecklistItems = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/tasks/${taskId}/checklist`);
      const fetchedItems = response.data || [];
      // #region agent log
      const logData = {location:'ChecklistCard.tsx:fetchChecklistItems',message:'Checklist items fetched',data:{itemCount:fetchedItems.length,completedItems:fetchedItems.filter((i:ChecklistItem) => i.completed).map((i:ChecklistItem) => ({id:i.id,completed:i.completed,title:i.title}))},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'K'};
      console.log('[DEBUG]', logData);
      fetch('http://127.0.0.1:7242/ingest/cd139110-7ae9-4714-9db3-1a053e28a16f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData)}).catch(()=>{});
      // #endregion
      setItems(fetchedItems);
    } catch (error: any) {
      console.error('[ChecklistCard] Failed to fetch checklist items:', error);
      console.error('[ChecklistCard] Error response:', error.response?.data);
      console.error('[ChecklistCard] Status:', error.response?.status);
      // Show error to user instead of silently failing
      if (error.response?.status === 403) {
        console.warn('[ChecklistCard] Access denied to checklist items');
      } else if (error.response?.status === 404) {
        console.warn('[ChecklistCard] Task not found');
      }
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
      
      // Validate response data
      if (!response.data || !response.data.id) {
        throw new Error('Invalid response from server');
      }
      
      setItems([...items, response.data]);
      setNewItemTitle('');
      setNewItemAssigneeId('');
      
      // Notify parent component (handle errors silently to not break the flow)
      if (onItemsChange) {
        try {
          await onItemsChange();
        } catch (callbackError) {
          console.error('Error in onItemsChange callback:', callbackError);
          // Don't show error to user as item was successfully added
        }
      }
    } catch (error: any) {
      console.error('Failed to add checklist item:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Failed to add checklist item';
      alert(errorMessage);
    } finally {
      setAddingItem(false);
    }
  };

  const handleToggleComplete = async (item: ChecklistItem) => {
    // #region agent log
    const logData = {location:'ChecklistCard.tsx:handleToggleComplete',message:'handleToggleComplete called',data:{itemId:item.id,currentCompleted:item.completed,newCompleted:!item.completed},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'};
    console.log('[DEBUG]', logData);
    fetch('http://127.0.0.1:7242/ingest/cd139110-7ae9-4714-9db3-1a053e28a16f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData)}).catch(()=>{});
    // #endregion
    // Allow update if user is assignee, creator, or has canEdit permission
    // This allows checklist updates even for rejected tasks
    const canUpdate = canEdit || item.assigneeId === user?.id || item.userId === user?.id;
    if (!canUpdate) {
      // #region agent log
      const logData2 = {location:'ChecklistCard.tsx:handleToggleComplete',message:'Update blocked',data:{itemId:item.id,canEdit,isAssignee:item.assigneeId === user?.id,isCreator:item.userId === user?.id},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'};
      console.log('[DEBUG]', logData2);
      fetch('http://127.0.0.1:7242/ingest/cd139110-7ae9-4714-9db3-1a053e28a16f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData2)}).catch(()=>{});
      // #endregion
      return;
    }

    try {
      const newCompletedState = !item.completed;
      const response = await api.patch(`/tasks/${taskId}/checklist/${item.id}`, {
        completed: newCompletedState,
      });
      // #region agent log
      const logData3 = {location:'ChecklistCard.tsx:handleToggleComplete',message:'API call successful',data:{itemId:item.id,requestedCompleted:newCompletedState,responseCompleted:response.data?.completed,responseData:response.data},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'};
      console.log('[DEBUG]', logData3);
      fetch('http://127.0.0.1:7242/ingest/cd139110-7ae9-4714-9db3-1a053e28a16f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData3)}).catch(()=>{});
      // #endregion
      // Ensure the response data has the correct completed state
      const updatedItem = response.data ? { ...response.data, completed: response.data.completed ?? newCompletedState } : { ...item, completed: newCompletedState };
      const updatedItems = items.map(i => i.id === item.id ? updatedItem : i);
      setItems(updatedItems);
      // #region agent log
      const logData4 = {location:'ChecklistCard.tsx:handleToggleComplete',message:'State updated',data:{itemId:item.id,updatedItemCompleted:updatedItems.find(i => i.id === item.id)?.completed,allItemsCompleted:updatedItems.filter(i => i.completed).length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'};
      console.log('[DEBUG]', logData4);
      fetch('http://127.0.0.1:7242/ingest/cd139110-7ae9-4714-9db3-1a053e28a16f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData4)}).catch(()=>{});
      // #endregion
      
      // Notify parent component (handle errors silently)
      if (onItemsChange) {
        try {
          await onItemsChange();
        } catch (callbackError) {
          console.error('Error in onItemsChange callback:', callbackError);
        }
      }
    } catch (error: any) {
      // #region agent log
      const logData5 = {location:'ChecklistCard.tsx:handleToggleComplete',message:'API call failed',data:{itemId:item.id,error:error.message,errorResponse:error.response?.data},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'F'};
      console.log('[DEBUG]', logData5);
      fetch('http://127.0.0.1:7242/ingest/cd139110-7ae9-4714-9db3-1a053e28a16f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData5)}).catch(()=>{});
      // #endregion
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
      
      // Notify parent component (handle errors silently)
      if (onItemsChange) {
        try {
          await onItemsChange();
        } catch (callbackError) {
          console.error('Error in onItemsChange callback:', callbackError);
        }
      }
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to delete checklist item');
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
      setEditingTitle('');
      setEditingAssigneeId('');
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to update checklist item');
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingTitle('');
    setEditingAssigneeId('');
  };

  // Selection handlers
  const handleSelectItem = (itemId: string) => {
    const item = items.find(i => i.id === itemId);
    
    // Don't allow selecting already-completed items
    if (item?.completed) {
      return;
    }
    
    const newSelected = new Set(selectedItems);
    if (newSelected.has(itemId)) {
      newSelected.delete(itemId);
    } else {
      newSelected.add(itemId);
    }
    setSelectedItems(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedItems.size === items.length) {
      setSelectedItems(new Set());
    } else {
      setSelectedItems(new Set(items.map(i => i.id)));
    }
  };

  const handleOpenBulkUpdate = () => {
    setShowBulkUpdateModal(true);
    setBulkUpdateDescription('');
  };

  const handleCloseBulkUpdate = () => {
    setShowBulkUpdateModal(false);
    setBulkUpdateDescription('');
    setSelectedItems(new Set());
  };

  const handleBulkUpdate = async () => {
    if (bulkUpdateBusy || selectedItems.size === 0) return;
    
    // #region agent log
    const logData = {location:'ChecklistCard.tsx:handleBulkUpdate',message:'Bulk update started',data:{selectedCount:selectedItems.size,selectedItems:Array.from(selectedItems)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'G'};
    console.log('[DEBUG]', logData);
    fetch('http://127.0.0.1:7242/ingest/cd139110-7ae9-4714-9db3-1a053e28a16f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData)}).catch(()=>{});
    // #endregion
    
    setBulkUpdateBusy(true);
    try {
      const selectedArray = Array.from(selectedItems);
      const description = bulkUpdateDescription.trim() || null;
      
      // Use bulk update endpoint to create single consolidated activity log
      const response = await api.patch(`/tasks/${taskId}/checklist/bulk`, {
        itemIds: selectedArray,
        description: description,
        completed: true, // Always mark as completed when bulk updating
      });
      
      // #region agent log
      const logData2 = {location:'ChecklistCard.tsx:handleBulkUpdate',message:'Bulk update API call successful',data:{selectedCount:selectedArray.length,updatedItemsCount:response.data?.length,updatedItems:response.data?.map((i:ChecklistItem) => ({id:i.id,completed:i.completed,title:i.title}))},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H'};
      console.log('[DEBUG]', logData2);
      fetch('http://127.0.0.1:7242/ingest/cd139110-7ae9-4714-9db3-1a053e28a16f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData2)}).catch(()=>{});
      // #endregion
      
      // Create a map of itemId to updated item
      const updatedItemsMap = new Map<string, ChecklistItem>();
      if (Array.isArray(response.data)) {
        response.data.forEach((item: ChecklistItem) => {
          updatedItemsMap.set(item.id, item);
        });
      }
      
      // Update local state - ensure all updated items have completed: true
      const updatedItems = items.map(item => {
        if (updatedItemsMap.has(item.id)) {
          const updatedItem = updatedItemsMap.get(item.id)!;
          // Ensure completed is true (bulk update always marks as completed)
          return { ...updatedItem, completed: true };
        }
        return item;
      });
      
      // #region agent log
      const logData3 = {location:'ChecklistCard.tsx:handleBulkUpdate',message:'State updated after bulk update',data:{updatedItemsCount:updatedItems.length,completedItems:updatedItems.filter(i => i.completed).map(i => ({id:i.id,completed:i.completed,title:i.title}))},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'I'};
      console.log('[DEBUG]', logData3);
      fetch('http://127.0.0.1:7242/ingest/cd139110-7ae9-4714-9db3-1a053e28a16f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData3)}).catch(()=>{});
      // #endregion
      
      setItems(updatedItems);
      // Don't clear selections immediately - let user see the update
      // Only clear after a short delay or when modal closes
      setShowBulkUpdateModal(false);
      setBulkUpdateDescription('');
      // Clear selections after a brief moment to show the update was successful
      setTimeout(() => {
        setSelectedItems(new Set());
      }, 500);
      
      if (onItemsChange) {
        try {
          await onItemsChange();
        } catch (callbackError) {
          console.error('Error in onItemsChange callback:', callbackError);
        }
      }
    } catch (error: any) {
      // #region agent log
      const logData4 = {location:'ChecklistCard.tsx:handleBulkUpdate',message:'Bulk update failed',data:{error:error.message,errorResponse:error.response?.data},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'J'};
      console.log('[DEBUG]', logData4);
      fetch('http://127.0.0.1:7242/ingest/cd139110-7ae9-4714-9db3-1a053e28a16f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData4)}).catch(()=>{});
      // #endregion
      console.error('Bulk update error:', error);
      alert(error.response?.data?.error || 'Failed to update checklist items');
    } finally {
      setBulkUpdateBusy(false);
    }
  };

  const formatDate = (value?: string | null) => {
    if (!value) return '';
    try {
      const date = new Date(value);
      if (isNaN(date.getTime())) return '';
      return format(date, 'MMM dd, yyyy • HH:mm');
    } catch (error) {
      return '';
    }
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
        {/* Bulk Update Button - appears when items are selected */}
        {selectedItems.size > 0 && (
          <button
            type="button"
            onClick={handleOpenBulkUpdate}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:bg-indigo-500 dark:hover:bg-indigo-600"
          >
            Update Selected ({selectedItems.size})
          </button>
        )}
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
            items.map((item, index) => (
              <div key={item.id}>
              <div
                className={`group flex items-center gap-2 rounded px-2 py-1.5 transition ${
                  item.completed
                    ? 'bg-slate-50 dark:bg-slate-900/50'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-900/50'
                }`}
              >
                {/* Number Badge */}
                <span className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-full bg-slate-200 dark:bg-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300">
                  {index + 1}
                </span>
                
                {/* Checkbox - ONLY selects for bulk update (doesn't complete immediately) */}
                {(canEdit || item.assigneeId === user?.id || item.userId === user?.id) && !item.completed && (
                  <input
                    type="checkbox"
                    checked={selectedItems.has(item.id)}
                    onChange={() => {
                      handleSelectItem(item.id);
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-purple-600 focus:ring-purple-500 focus:ring-2 cursor-pointer dark:border-slate-600 dark:bg-slate-700"
                    style={{
                      backgroundColor: selectedItems.has(item.id) ? '#9333ea' : undefined,
                      borderColor: selectedItems.has(item.id) ? '#9333ea' : undefined,
                    }}
                    title="Select for update"
                  />
                )}
                
                {/* Completed indicator - show checkmark for completed items */}
                {item.completed && (
                  <span className="flex-shrink-0 h-4 w-4 flex items-center justify-center rounded border border-green-500 bg-green-500 text-white" title="Completed">
                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </span>
                )}
                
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
                    <div className="w-40">
                      <SearchableUserSelect
                        users={users}
                        value={editingAssigneeId || null}
                        onChange={(userId) => setEditingAssigneeId(userId || '')}
                        placeholder="Assign (optional)"
                      />
                    </div>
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
                    
                    {/* Completed badge - show if item is already completed */}
                    {item.completed && (
                      <span className="ml-2 text-xs text-green-600 dark:text-green-400 font-medium flex-shrink-0">
                        ✓ Completed
                      </span>
                    )}

                    {/* Assignee Badge - Compact */}
                    {item.assignee && (
                      <span className="text-xs px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                        {item.assignee.name}
                      </span>
                    )}

                    {/* Description indicator */}
                    {item.description && (
                      <span className="text-xs text-slate-400 dark:text-slate-500" title={item.description}>
                        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </span>
                    )}

                    {/* Actions - Only show on hover */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleStartEdit(item)}
                          className="p-1.5 rounded text-xs text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:text-slate-300 dark:hover:bg-slate-700 transition"
                          title="Edit Title"
                        >
                          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                      )}
                      {/* Only show delete if user is creator AND task hasn't been forwarded */}
                      {item.userId === user?.id && !hasBeenForwarded && (
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          className="p-1.5 rounded text-xs text-rose-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition"
                          title="Delete"
                        >
                          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </>
                )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Bulk Update Modal */}
        {showBulkUpdateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
            <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Update Selected Items ({selectedItems.size})
                </h3>
                <button
                  type="button"
                  onClick={handleCloseBulkUpdate}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-300 transition"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Selected Items List */}
              <div className="mb-4 max-h-48 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-3">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Selected Items:
                </p>
                <ul className="space-y-1">
                  {Array.from(selectedItems).map(itemId => {
                    const item = items.find(i => i.id === itemId);
                    return item ? (
                      <li key={itemId} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                        <svg className="h-4 w-4 text-indigo-600 dark:text-indigo-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span className={item.completed ? 'line-through text-slate-500' : ''}>{item.title}</span>
                      </li>
                    ) : null;
                  })}
                </ul>
              </div>

              {/* Description/Notes Textarea */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Description / Notes
                  <span className="text-slate-400 dark:text-slate-500 ml-1 text-xs">(optional - will be applied to all selected items)</span>
                </label>
                <textarea
                  value={bulkUpdateDescription}
                  onChange={(e) => setBulkUpdateDescription(e.target.value)}
                  rows={4}
                  placeholder="Add description, notes, or completion details for all selected items..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 transition"
                />
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  All selected items will be marked as completed and acknowledged with this description.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={handleBulkUpdate}
                  disabled={bulkUpdateBusy}
                  className="flex-1 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:from-indigo-700 hover:to-indigo-800 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:from-indigo-500 dark:to-indigo-600 dark:hover:from-indigo-600 dark:hover:to-indigo-700"
                >
                  {bulkUpdateBusy ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Updating...
                    </span>
                  ) : (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Complete & Acknowledge Selected ({selectedItems.size})
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleCloseBulkUpdate}
                  disabled={bulkUpdateBusy}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-all duration-150 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Add New Item - Single Line Form */}
        {canEdit && (
          <div className="flex items-center gap-2 rounded-lg border border-slate-300 p-2 dark:border-slate-600">
            <input
              type="text"
              value={newItemTitle}
              onChange={(e) => setNewItemTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newItemTitle.trim()) {
                  handleAddItem();
                }
              }}
              placeholder="Add checklist item..."
              className="flex-1 rounded border border-slate-300 px-2 py-1.5 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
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
          </div>
        )}
      </div>
    </div>
  );
};

export default ChecklistCard;


