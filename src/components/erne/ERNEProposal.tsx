/**
 * ERNE Proposal Component
 * Displays structured task proposal with editable fields
 */

import { useState } from 'react';
import { format } from 'date-fns';
import type { TaskSlots } from '../../hooks/useERNESlots';

interface ERNEProposalProps {
  slots: Partial<TaskSlots>;
  requiresQuestion?: boolean;
  question?: string;
  suggestions?: {
    assignee?: { id: string; name: string; reason: string };
  };
  onDeltaUpdate: (input: string) => void;
  onCreateTask: () => void;
  isCreating: boolean;
}

export default function ERNEProposal({
  slots,
  requiresQuestion,
  question,
  suggestions,
  onDeltaUpdate,
  onCreateTask,
  isCreating,
}: ERNEProposalProps) {
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  const handleFieldEdit = (field: string, currentValue: string) => {
    setEditingField(field);
    setEditValue(currentValue);
  };

  const handleFieldSave = (field: string) => {
    if (editValue.trim()) {
      // Create delta input based on field
      let deltaInput = '';
      switch (field) {
        case 'assignee':
          deltaInput = `Change assignee to ${editValue}`;
          break;
        case 'dueDate':
          deltaInput = `Change due date to ${editValue}`;
          break;
        case 'priority':
          deltaInput = `Make it ${editValue}`;
          break;
        default:
          deltaInput = `${field}: ${editValue}`;
      }
      onDeltaUpdate(deltaInput);
    }
    setEditingField(null);
    setEditValue('');
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return null;
    try {
      const date = new Date(dateStr);
      return format(date, 'EEE, MMM d, yyyy');
    } catch {
      return dateStr;
    }
  };

  const getPriorityColor = (priority?: string) => {
    switch (priority) {
      case 'urgent':
        return 'text-red-600 dark:text-red-400';
      case 'high':
        return 'text-orange-600 dark:text-orange-400';
      case 'low':
        return 'text-slate-500 dark:text-slate-400';
      default:
        return 'text-slate-700 dark:text-slate-300';
    }
  };

  return (
    <div className="space-y-4">
      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
        Here's what I've set up:
      </div>

      <div className="space-y-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4">
        {/* Title */}
        {slots.title && (
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">Title:</span>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {slots.title}
              </p>
            </div>
          </div>
        )}

        {/* Assignee */}
        {slots.assigneeName && (
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">Assignee:</span>
              <div className="flex items-center gap-2 mt-0.5">
                <p className="text-sm text-slate-900 dark:text-slate-100">
                  {slots.assigneeName}
                </p>
                {suggestions?.assignee && suggestions.assignee.id === slots.assigneeId && (
                  <span className="text-xs text-slate-500 dark:text-slate-400">(suggested)</span>
                )}
                {slots.assigneeId && slots.assigneeName === 'You' && (
                  <span className="text-xs text-slate-500 dark:text-slate-400">(self-assigned)</span>
                )}
              </div>
            </div>
            <button
              onClick={() => handleFieldEdit('assignee', slots.assigneeName || '')}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Change
            </button>
          </div>
        )}

        {/* Due Date */}
        {slots.dueDate && (
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">Due Date:</span>
              <p className="text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                {formatDate(slots.dueDate) || slots.dueDate}
              </p>
            </div>
            <button
              onClick={() => handleFieldEdit('dueDate', slots.dueDate || '')}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Change
            </button>
          </div>
        )}

        {/* Project */}
        {slots.projectName && (
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">Project:</span>
              <p className="text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                {slots.projectName}
              </p>
            </div>
          </div>
        )}

        {/* Approval */}
        {slots.approvalType && (
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">Approval:</span>
              <p className="text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                {slots.approvalType === '360' ? '360°' : slots.approvalType}
              </p>
            </div>
          </div>
        )}

        {/* Priority */}
        {slots.priority && (
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">Priority:</span>
              <p className={`text-sm font-medium mt-0.5 ${getPriorityColor(slots.priority)}`}>
                {slots.priority.charAt(0).toUpperCase() + slots.priority.slice(1)}
              </p>
            </div>
            <button
              onClick={() => handleFieldEdit('priority', slots.priority || '')}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Change
            </button>
          </div>
        )}
      </div>

      {/* Question */}
      {requiresQuestion && question && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 p-3">
          <p className="text-sm text-amber-800 dark:text-amber-200">{question}</p>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-3">
        <button
          onClick={onCreateTask}
          disabled={isCreating || !slots.title || (requiresQuestion && !slots.assigneeId)}
          className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isCreating ? 'Creating...' : 'Create Task'}
        </button>
        <button
          onClick={() => onDeltaUpdate('')}
          className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
        >
          Cancel
        </button>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
        Confirm to create, or tell me what to change.
      </p>
    </div>
  );
}


