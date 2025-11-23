import { useState } from 'react';
import ModernCalendar from '../shared/ModernCalendar';

interface User {
  id: string;
  name: string;
  email: string;
}

interface AgendaItem {
  itemNumber: number;
  title: string;
  description: string;
  category: 'discussion' | 'decision' | 'action_item' | 'information';
  actionRequired: boolean;
  assignedToId?: string;
  dueDate?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  autoCreateTask: boolean;
  decision?: string;
  decisionMakerId?: string;
  decisionDate?: string;
  followUpRequired: boolean;
  followUpDate?: string;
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
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [newItem, setNewItem] = useState<Partial<AgendaItem>>({
    category: 'discussion',
    actionRequired: false,
    autoCreateTask: true,
    followUpRequired: false,
  });

  const addItem = () => {
    if (!newItem.title?.trim()) return;

    const item: AgendaItem = {
      itemNumber: items.length + 1,
      title: newItem.title || '',
      description: newItem.description || '',
      category: (newItem.category as any) || 'discussion',
      actionRequired: newItem.actionRequired || false,
      assignedToId: newItem.assignedToId,
      dueDate: newItem.dueDate,
      priority: newItem.priority,
      autoCreateTask: newItem.autoCreateTask !== false,
      decision: newItem.decision,
      decisionMakerId: newItem.decisionMakerId,
      decisionDate: newItem.decisionDate,
      followUpRequired: newItem.followUpRequired || false,
      followUpDate: newItem.followUpDate,
    };

    onItemsChange([...items, item]);
    setNewItem({
      category: 'discussion',
      actionRequired: false,
      autoCreateTask: true,
      followUpRequired: false,
    });
  };

  const removeItem = (index: number) => {
    const updated = items.filter((_, i) => i !== index).map((item, idx) => ({
      ...item,
      itemNumber: idx + 1,
    }));
    onItemsChange(updated);
  };

  const updateItem = (index: number, field: keyof AgendaItem, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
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
      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200/60 dark:border-slate-700/60 bg-white/95 dark:bg-slate-800/60 backdrop-blur-sm">
        <table className="w-full">
          <thead className="bg-gradient-to-r from-slate-50 to-slate-100 dark:from-slate-800 dark:via-slate-700 dark:to-slate-800 border-b border-slate-200 dark:border-slate-700">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                #
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Agenda/Title
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Category
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Action Item
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Assignee
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Report To
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Due Date
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Priority
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Auto Task
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
            {items.map((item, index) => (
              <tr
                key={index}
                className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                <td className="px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                  {item.itemNumber}
                </td>
                <td className="px-4 py-3">
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => updateItem(index, 'title', e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    placeholder="Agenda title"
                  />
                </td>
                <td className="px-4 py-3">
                  <select
                    value={item.category}
                    onChange={(e) =>
                      updateItem(index, 'category', e.target.value)
                    }
                    className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="discussion">Discussion</option>
                    <option value="decision">Decision</option>
                    <option value="action_item">Action Item</option>
                    <option value="information">Information</option>
                  </select>
                </td>
                <td className="px-4 py-3">
                  <div className="space-y-2">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={item.actionRequired}
                        onChange={(e) =>
                          updateItem(index, 'actionRequired', e.target.checked)
                        }
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700"
                      />
                      <span className="text-xs text-slate-600 dark:text-slate-400">
                        Required
                      </span>
                    </label>
                    {item.actionRequired && (
                      <textarea
                        value={item.description || ''}
                        onChange={(e) =>
                          updateItem(index, 'description', e.target.value)
                        }
                        rows={2}
                        className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                        placeholder="Action description"
                      />
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <select
                    value={item.assignedToId || ''}
                    onChange={(e) =>
                      updateItem(
                        index,
                        'assignedToId',
                        e.target.value || undefined
                      )
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="">Select...</option>
                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <select
                    value={item.decisionMakerId || ''}
                    onChange={(e) =>
                      updateItem(
                        index,
                        'decisionMakerId',
                        e.target.value || undefined
                      )
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="">Select...</option>
                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <ModernCalendar
                    value={
                      item.dueDate ? new Date(item.dueDate) : undefined
                    }
                    onChange={(date) => {
                      if (date) {
                        updateItem(
                          index,
                          'dueDate',
                          date.toISOString().split('T')[0]
                        );
                      } else {
                        updateItem(index, 'dueDate', undefined);
                      }
                    }}
                    placeholder="Select date"
                  />
                </td>
                <td className="px-4 py-3">
                  <select
                    value={item.priority || ''}
                    onChange={(e) =>
                      updateItem(index, 'priority', e.target.value || undefined)
                    }
                    className={`w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 ${getPriorityColor(item.priority)}`}
                  >
                    <option value="">-</option>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </td>
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={item.autoCreateTask}
                    onChange={(e) =>
                      updateItem(index, 'autoCreateTask', e.target.checked)
                    }
                    disabled={!item.actionRequired}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700"
                  />
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors"
                    aria-label="Remove item"
                  >
                    <svg
                      className="h-5 w-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add New Item Form */}
      <div className="rounded-lg border border-slate-200/60 dark:border-slate-700/60 bg-slate-50/95 dark:bg-slate-800/40 backdrop-blur-sm p-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
          Add New Agenda Item
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          <div className="md:col-span-2">
            <input
              type="text"
              value={newItem.title || ''}
              onChange={(e) =>
                setNewItem({ ...newItem, title: e.target.value })
              }
              placeholder="Agenda Item Title *"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <select
              value={newItem.category || 'discussion'}
              onChange={(e) =>
                setNewItem({ ...newItem, category: e.target.value as any })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="discussion">Discussion</option>
              <option value="decision">Decision</option>
              <option value="action_item">Action Item</option>
              <option value="information">Information</option>
            </select>
          </div>
          <div className="md:col-span-2 lg:col-span-3">
            <textarea
              value={newItem.description || ''}
              onChange={(e) =>
                setNewItem({ ...newItem, description: e.target.value })
              }
              rows={2}
              placeholder="Description (optional)"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={newItem.actionRequired || false}
                onChange={(e) =>
                  setNewItem({ ...newItem, actionRequired: e.target.checked })
                }
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700"
              />
              <span className="text-sm text-slate-700 dark:text-slate-300">
                Action Required
              </span>
            </label>
          </div>
          {newItem.actionRequired && (
            <>
              <div>
                <select
                  value={newItem.assignedToId || ''}
                  onChange={(e) =>
                    setNewItem({
                      ...newItem,
                      assignedToId: e.target.value || undefined,
                    })
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">Assign To</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <select
                  value={newItem.decisionMakerId || ''}
                  onChange={(e) =>
                    setNewItem({
                      ...newItem,
                      decisionMakerId: e.target.value || undefined,
                    })
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">Report To</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <ModernCalendar
                  value={
                    newItem.dueDate ? new Date(newItem.dueDate) : undefined
                  }
                  onChange={(date) => {
                    if (date) {
                      setNewItem({
                        ...newItem,
                        dueDate: date.toISOString().split('T')[0],
                      });
                    } else {
                      setNewItem({ ...newItem, dueDate: undefined });
                    }
                  }}
                  placeholder="Due Date"
                />
              </div>
              <div>
                <select
                  value={newItem.priority || ''}
                  onChange={(e) =>
                    setNewItem({
                      ...newItem,
                      priority: (e.target.value as any) || undefined,
                    })
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">Priority</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={newItem.autoCreateTask !== false}
                    onChange={(e) =>
                      setNewItem({ ...newItem, autoCreateTask: e.target.checked })
                    }
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700"
                  />
                  <span className="text-sm text-slate-700 dark:text-slate-300">
                    Auto-create Task
                  </span>
                </label>
              </div>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={addItem}
          disabled={!newItem.title?.trim()}
          className="mt-4 w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-600"
        >
          Add Agenda Item
        </button>
      </div>
    </div>
  );
};

export default AgendaItemsTable;

