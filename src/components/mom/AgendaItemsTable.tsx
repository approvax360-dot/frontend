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

interface AgendaItem {
  id?: string;
  itemNumber: number | string; // Int in DB, but can be string in frontend
  displayNumber?: string; // Computed hierarchical display: "1", "1.1", "1.2", etc.
  title: string;
  description: string;
  category: 'discussion' | 'decision' | 'action_item' | 'information';
  parentAgendaItemId?: string;
  parentItemNumber?: string; // For frontend reference when creating
  assignedToId?: string;
  reportToId?: string;
  dueDate?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  decision?: string;
  decisionMakerId?: string;
  decisionDate?: string;
  followUpRequired: boolean;
  followUpDate?: string;
  taskId?: string; // Linked task ID
}

interface AgendaItemsTableProps {
  items: AgendaItem[];
  onItemsChange: (items: AgendaItem[]) => void;
  users: User[];
}

const AgendaItemsTable = ({
  items,
  onItemsChange,
  users,
}: AgendaItemsTableProps) => {
  const navigate = useNavigate();
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [newAgendaItem, setNewAgendaItem] = useState<Partial<AgendaItem>>({
    category: 'discussion',
    followUpRequired: false,
  });
  const [newActionItems, setNewActionItems] = useState<Map<string, Partial<AgendaItem>>>(new Map());

  // Parse date value from backend (YYYY-MM-DD string) to Date object at local midnight
  const parseDateValue = (value: string | null | undefined) => {
    if (!value) return null;
    // If it's already YYYY-MM-DD format, create date at local midnight
    if (value.match(/^\d{4}-\d{2}-\d{2}$/)) {
      const [year, month, day] = value.split('-').map(Number);
      return new Date(year, month - 1, day, 0, 0, 0, 0); // Local midnight, no timezone conversion
    }
    // If it's an ISO string from backend, extract date part
    if (value.includes('T')) {
      const datePart = value.split('T')[0];
      const [year, month, day] = datePart.split('-').map(Number);
      return new Date(year, month - 1, day, 0, 0, 0, 0); // Local midnight
    }
    // Fallback: try parsing as-is
    const date = new Date(value);
    if (isNaN(date.getTime())) return null;
    // Extract date components and create at local midnight
    const year = date.getFullYear();
    const month = date.getMonth();
    const day = date.getDate();
    return new Date(year, month, day, 0, 0, 0, 0);
  };

  // Separate agenda items from action items
  const agendaItems = items.filter((item) => item.category !== 'action_item' && !item.parentAgendaItemId);
  const actionItemsByParent = new Map<string, AgendaItem[]>();
  
  // Create a map of parent agenda item ID to itemNumber for lookup
  const parentIdToItemNumber = new Map<string, string | number>();
  agendaItems.forEach((item) => {
    if (item.id) {
      parentIdToItemNumber.set(item.id, item.itemNumber);
    }
  });
  
  items
    .filter((item) => item.category === 'action_item' || item.parentAgendaItemId)
    .forEach((item) => {
      // Group by parent ID if available (from backend)
      if (item.parentAgendaItemId) {
        const parentKey = item.parentAgendaItemId;
        if (!actionItemsByParent.has(parentKey)) {
          actionItemsByParent.set(parentKey, []);
        }
        actionItemsByParent.get(parentKey)!.push(item);
        
        // Also group by parent's itemNumber for retrieval by itemNumber
        const parentItemNumber = parentIdToItemNumber.get(parentKey);
        if (parentItemNumber !== undefined) {
          const itemNumKey = String(parentItemNumber);
          if (!actionItemsByParent.has(itemNumKey)) {
            actionItemsByParent.set(itemNumKey, []);
          }
          // Only add if not already added (avoid duplicates)
          if (!actionItemsByParent.get(itemNumKey)!.some(ai => ai.id === item.id)) {
            actionItemsByParent.get(itemNumKey)!.push(item);
          }
        }
      } else if (item.parentItemNumber) {
        // Group by parentItemNumber (for new items being created)
        const parentKey = String(item.parentItemNumber);
        if (!actionItemsByParent.has(parentKey)) {
          actionItemsByParent.set(parentKey, []);
        }
        actionItemsByParent.get(parentKey)!.push(item);
      }
    });

  const toggleExpand = (itemNumber: string) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(itemNumber)) {
      newExpanded.delete(itemNumber);
    } else {
      newExpanded.add(itemNumber);
    }
    setExpandedItems(newExpanded);
  };

  const addAgendaItem = () => {
    if (!newAgendaItem.title?.trim()) return;

    const itemNumber = String(agendaItems.length + 1);
    const item: AgendaItem = {
      itemNumber,
      title: newAgendaItem.title || '',
      description: newAgendaItem.description || '',
      category: (newAgendaItem.category as any) || 'discussion',
      decision: newAgendaItem.decision,
      decisionMakerId: newAgendaItem.decisionMakerId,
      decisionDate: newAgendaItem.decisionDate,
      followUpRequired: newAgendaItem.followUpRequired || false,
      followUpDate: newAgendaItem.followUpDate,
    };

    onItemsChange([...items, item]);
    setNewAgendaItem({
      category: 'discussion',
      followUpRequired: false,
    });
  };

  const addActionItem = (parentItemNumber: string) => {
    const actionItem = newActionItems.get(parentItemNumber);
    if (!actionItem?.title?.trim()) return;

    const parentActions = actionItemsByParent.get(parentItemNumber) || [];
    const subItemNumber = `${parentItemNumber}.${parentActions.length + 1}`;

    const item: AgendaItem = {
      itemNumber: subItemNumber,
      title: actionItem.title || '',
      description: actionItem.description || '',
      category: 'action_item',
      parentItemNumber,
      assignedToId: actionItem.assignedToId,
      reportToId: actionItem.reportToId,
      dueDate: actionItem.dueDate,
      priority: actionItem.priority,
      followUpRequired: false,
    };

    onItemsChange([...items, item]);
    const newMap = new Map(newActionItems);
    newMap.delete(parentItemNumber);
    setNewActionItems(newMap);
  };

  const removeItem = (itemNumber: string | number) => {
    // Normalize itemNumber to string for comparison
    const targetItemNumber = String(itemNumber);
    
    // Remove the item and all its children (action items)
    const updated = items.filter((item) => {
      const itemNum = String(item.itemNumber);
      const displayNum = item.displayNumber || itemNum;
      
      // Remove if it's the exact match
      if (itemNum === targetItemNumber || displayNum === targetItemNumber) {
        return false;
      }
      
      // Remove action items that belong to this parent
      // Check if displayNumber starts with parent (e.g., "1.1", "1.2" for parent "1")
      if (displayNum.startsWith(`${targetItemNumber}.`)) {
        return false;
      }
      
      // Also check parentItemNumber
      if (item.parentItemNumber) {
        const parentNum = String(item.parentItemNumber);
        if (parentNum === targetItemNumber) {
          return false;
        }
      }
      
      return true;
    });
    
    // Renumber remaining agenda items
    const remainingAgendaItems = updated.filter((item) => item.category !== 'action_item' && !item.parentAgendaItemId);
    const renumbered = updated.map((item) => {
      if (item.category === 'action_item' || item.parentAgendaItemId) {
        return item; // Keep action items as is for now
      }
      const newIndex = remainingAgendaItems.findIndex((ai) => {
        const aiNum = String(ai.itemNumber);
        const itemNum = String(item.itemNumber);
        return aiNum === itemNum;
      });
      return {
        ...item,
        itemNumber: newIndex + 1, // Keep as number for consistency
        displayNumber: String(newIndex + 1),
      };
    });

    onItemsChange(renumbered);
  };

  const updateItem = (itemNumber: string | number, field: keyof AgendaItem, value: any) => {
    const targetItemNumber = String(itemNumber);
    const updated = items.map((item) => {
      const itemNum = String(item.itemNumber);
      const displayNum = item.displayNumber || itemNum;
      
      // Match by either itemNumber or displayNumber
      if (itemNum === targetItemNumber || displayNum === targetItemNumber) {
        return { ...item, [field]: value };
      }
      return item;
    });
    onItemsChange(updated);
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'action_item':
        return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300';
      case 'decision':
        return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300';
      case 'information':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300';
      default:
        return 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300';
    }
  };

  const getPriorityColor = (priority?: string) => {
    switch (priority) {
      case 'urgent':
        return 'text-red-600 dark:text-red-400';
      case 'high':
        return 'text-orange-600 dark:text-orange-400';
      case 'medium':
        return 'text-yellow-600 dark:text-yellow-400';
      case 'low':
        return 'text-green-600 dark:text-green-400';
      default:
        return 'text-slate-500 dark:text-slate-400';
    }
  };

  return (
    <div className="space-y-4">
      {/* Agenda Items Section */}
      <div className="space-y-3">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Agenda Items
        </h3>

        {agendaItems.map((item) => {
          const isExpanded = expandedItems.has(item.itemNumber);
          // Try to get action items by parent ID first (for items loaded from backend),
          // then fallback to itemNumber (for new items or backward compatibility)
          const actionItemsById = item.id ? actionItemsByParent.get(item.id) || [] : [];
          const actionItemsByNumber = actionItemsByParent.get(String(item.itemNumber)) || [];
          // Use the one that has items, or combine if both have items (shouldn't happen, but safe)
          const actionItems = actionItemsById.length > 0 ? actionItemsById : actionItemsByNumber;
          const isAddingAction = newActionItems.has(item.itemNumber);
          const newActionItem = newActionItems.get(item.itemNumber) || {};

          return (
            <div
              key={item.itemNumber}
              className="rounded-lg border border-slate-200/60 dark:border-slate-700/60 bg-white/95 dark:bg-slate-800/60 backdrop-blur-sm overflow-hidden"
            >
              {/* Main Agenda Item */}
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-sm font-semibold text-indigo-700 dark:text-indigo-300">
                    {item.itemNumber}
                  </div>
                  <div className="flex-1 space-y-3">
                    <div className="flex items-start gap-2">
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) => updateItem(item.itemNumber, 'title', e.target.value)}
                        className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                        placeholder="Agenda item title"
                      />
                      <select
                        value={item.category}
                        onChange={(e) => updateItem(item.itemNumber, 'category', e.target.value)}
                        className={`rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 ${getCategoryColor(item.category)}`}
                      >
                        <option value="discussion">Discussion</option>
                        <option value="decision">Decision</option>
                        <option value="action_item">Action Item</option>
                        <option value="information">Information</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => removeItem(item.displayNumber || item.itemNumber)}
                        className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors p-2"
                        aria-label="Remove item"
                      >
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>

                    <textarea
                      value={item.description || ''}
                      onChange={(e) => updateItem(item.itemNumber, 'description', e.target.value)}
                      rows={2}
                      placeholder="Description..."
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 resize-y"
                    />

                    {/* Decision Fields (only for decision category) */}
                    {item.category === 'decision' && (
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 pt-2 border-t border-slate-200 dark:border-slate-700">
                        <div className="md:col-span-3">
                          <input
                            type="text"
                            value={item.decision || ''}
                            onChange={(e) => updateItem(item.itemNumber, 'decision', e.target.value)}
                            placeholder="Decision"
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <SearchableUserSelect
                            users={users}
                            value={item.decisionMakerId || null}
                            onChange={(userId) => updateItem(item.itemNumber, 'decisionMakerId', userId || undefined)}
                            placeholder="Decision Maker"
                            className="text-sm"
                          />
                        </div>
                        <div>
                          <ModernCalendar
                            value={parseDateValue(item.decisionDate)}
                            onChange={(date) => {
                              updateItem(item.itemNumber, 'decisionDate', date ? format(date, 'yyyy-MM-dd') : undefined);
                            }}
                            placeholder="Decision Date"
                          />
                        </div>
                      </div>
                    )}

                    {/* Action Items Section */}
                    {actionItems.length > 0 && (
                      <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                        {actionItems.map((actionItem) => {
                          // #region agent log
                          if (typeof window !== 'undefined') {
                            fetch('http://127.0.0.1:7242/ingest/cd139110-7ae9-4714-9db3-1a053e28a16f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AgendaItemsTable.tsx:345',message:'Rendering action item',data:{actionItemId:actionItem.id,actionItemTitle:actionItem.title,actionItemTaskId:actionItem.taskId,hasTaskId:!!actionItem.taskId,category:actionItem.category},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
                          }
                          // #endregion
                          return (
                            <div
                              key={actionItem.itemNumber}
                              className="ml-4 pl-4 border-l-2 border-indigo-300 dark:border-indigo-700 rounded-r-lg bg-indigo-50/50 dark:bg-indigo-900/10 p-3 space-y-2"
                            >
                            <div className="flex items-start gap-2">
                              <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                                {actionItem.displayNumber || actionItem.itemNumber}
                              </span>
                              <input
                                type="text"
                                value={actionItem.title}
                                onChange={(e) => updateItem(actionItem.itemNumber, 'title', e.target.value)}
                                className="flex-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                                placeholder="Action item title"
                              />
                              <button
                                type="button"
                                onClick={() => removeItem(actionItem.displayNumber || actionItem.itemNumber)}
                                className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors p-1"
                              >
                                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                            <textarea
                              value={actionItem.description || ''}
                              onChange={(e) => updateItem(actionItem.itemNumber, 'description', e.target.value)}
                              rows={2}
                              placeholder="Description..."
                              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 resize-y"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <SearchableUserSelect
                                  users={users}
                                  value={actionItem.assignedToId || null}
                                  onChange={(userId) => updateItem(actionItem.itemNumber, 'assignedToId', userId || undefined)}
                                  placeholder="Assignee"
                                  className="text-xs"
                                />
                              </div>
                              <div>
                                <SearchableUserSelect
                                  users={users}
                                  value={actionItem.reportToId || null}
                                  onChange={(userId) => updateItem(actionItem.itemNumber, 'reportToId', userId || undefined)}
                                  placeholder="Report To"
                                  className="text-xs"
                                />
                              </div>
                              <div>
                                <ModernCalendar
                                  value={parseDateValue(actionItem.dueDate)}
                                  onChange={(date) => {
                                    updateItem(actionItem.itemNumber, 'dueDate', date ? format(date, 'yyyy-MM-dd') : undefined);
                                  }}
                                  placeholder="Due Date"
                                />
                              </div>
                              <div>
                                <select
                                  value={actionItem.priority || ''}
                                  onChange={(e) => updateItem(actionItem.itemNumber, 'priority', e.target.value || undefined)}
                                  className={`w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 ${getPriorityColor(actionItem.priority)}`}
                                >
                                  <option value="">Priority</option>
                                  <option value="low">Low</option>
                                  <option value="medium">Medium</option>
                                  <option value="high">High</option>
                                  <option value="urgent">Urgent</option>
                                </select>
                              </div>
                            </div>
                            {/* Linked Task Display */}
                            {actionItem.taskId && (
                              <div className="mt-2 pt-2 border-t border-indigo-200 dark:border-indigo-800">
                                <a
                                  href={`/tasks/${actionItem.taskId}`}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    navigate(`/tasks/${actionItem.taskId}`);
                                  }}
                                  className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium underline"
                                >
                                  <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                  </svg>
                                  View Linked Task
                                </a>
                              </div>
                            )}
                          </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Add Action Item Form */}
                    {isAddingAction ? (
                      <div className="ml-4 pl-4 border-l-2 border-indigo-300 dark:border-indigo-700 rounded-r-lg bg-indigo-50/50 dark:bg-indigo-900/10 p-3 space-y-2">
                        <input
                          type="text"
                          value={newActionItem.title || ''}
                          onChange={(e) => {
                            const newMap = new Map(newActionItems);
                            newMap.set(item.itemNumber, { ...newActionItem, title: e.target.value });
                            setNewActionItems(newMap);
                          }}
                          placeholder="Action item title"
                          className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                        />
                        <textarea
                          value={newActionItem.description || ''}
                          onChange={(e) => {
                            const newMap = new Map(newActionItems);
                            newMap.set(item.itemNumber, { ...newActionItem, description: e.target.value });
                            setNewActionItems(newMap);
                          }}
                          rows={2}
                          placeholder="Description..."
                          className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 resize-y"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <SearchableUserSelect
                              users={users}
                              value={newActionItem.assignedToId || null}
                              onChange={(userId) => {
                                const newMap = new Map(newActionItems);
                                newMap.set(item.itemNumber, { ...newActionItem, assignedToId: userId || undefined });
                                setNewActionItems(newMap);
                              }}
                              placeholder="Assignee"
                              className="text-xs"
                            />
                          </div>
                          <div>
                            <SearchableUserSelect
                              users={users}
                              value={newActionItem.reportToId || null}
                              onChange={(userId) => {
                                const newMap = new Map(newActionItems);
                                newMap.set(item.itemNumber, { ...newActionItem, reportToId: userId || undefined });
                                setNewActionItems(newMap);
                              }}
                              placeholder="Report To"
                              className="text-xs"
                            />
                          </div>
                          <div>
                            <ModernCalendar
                              value={parseDateValue(newActionItem.dueDate)}
                              onChange={(date) => {
                                const newMap = new Map(newActionItems);
                                newMap.set(item.itemNumber, { ...newActionItem, dueDate: date ? format(date, 'yyyy-MM-dd') : undefined });
                                setNewActionItems(newMap);
                              }}
                              placeholder="Due Date"
                            />
                          </div>
                          <div>
                            <select
                              value={newActionItem.priority || ''}
                              onChange={(e) => {
                                const newMap = new Map(newActionItems);
                                newMap.set(item.itemNumber, { ...newActionItem, priority: e.target.value as any || undefined });
                                setNewActionItems(newMap);
                              }}
                              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800"
                            >
                              <option value="">Priority</option>
                              <option value="low">Low</option>
                              <option value="medium">Medium</option>
                              <option value="high">High</option>
                              <option value="urgent">Urgent</option>
                            </select>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => addActionItem(item.itemNumber)}
                            disabled={!newActionItem.title?.trim()}
                            className="flex-1 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Add Action Item
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const newMap = new Map(newActionItems);
                              newMap.delete(item.itemNumber);
                              setNewActionItems(newMap);
                            }}
                            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const newMap = new Map(newActionItems);
                          newMap.set(item.itemNumber, {});
                          setNewActionItems(newMap);
                        }}
                        className="mt-2 flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 transition-colors"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        Add Action Item
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add New Agenda Item Form */}
      <div className="rounded-lg border border-slate-200/60 dark:border-slate-700/60 bg-slate-50/95 dark:bg-slate-800/40 backdrop-blur-sm p-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
          Add New Agenda Item
        </h3>
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="md:col-span-2">
              <input
                type="text"
                value={newAgendaItem.title || ''}
                onChange={(e) => setNewAgendaItem({ ...newAgendaItem, title: e.target.value })}
                placeholder="Agenda Item Title *"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <select
                value={newAgendaItem.category || 'discussion'}
                onChange={(e) => setNewAgendaItem({ ...newAgendaItem, category: e.target.value as any })}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="discussion">Discussion</option>
                <option value="decision">Decision</option>
                <option value="action_item">Action Item</option>
                <option value="information">Information</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <textarea
                value={newAgendaItem.description || ''}
                onChange={(e) => setNewAgendaItem({ ...newAgendaItem, description: e.target.value })}
                rows={2}
                placeholder="Description (optional)"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            {newAgendaItem.category === 'decision' && (
              <>
                <div className="md:col-span-2">
                  <input
                    type="text"
                    value={newAgendaItem.decision || ''}
                    onChange={(e) => setNewAgendaItem({ ...newAgendaItem, decision: e.target.value })}
                    placeholder="Decision"
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <SearchableUserSelect
                    users={users}
                    value={newAgendaItem.decisionMakerId || null}
                    onChange={(userId) => setNewAgendaItem({ ...newAgendaItem, decisionMakerId: userId || undefined })}
                    placeholder="Decision Maker"
                    className="text-sm"
                  />
                </div>
                <div>
                  <ModernCalendar
                    value={parseDateValue(newAgendaItem.decisionDate)}
                    onChange={(date) => {
                      setNewAgendaItem({ ...newAgendaItem, decisionDate: date ? format(date, 'yyyy-MM-dd') : undefined });
                    }}
                    placeholder="Decision Date"
                  />
                </div>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={addAgendaItem}
            disabled={!newAgendaItem.title?.trim()}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-600"
          >
            Add Agenda Item
          </button>
        </div>
      </div>
    </div>
  );
};

export default AgendaItemsTable;
