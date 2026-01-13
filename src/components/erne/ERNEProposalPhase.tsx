/**
 * ERNE Proposal Phase
 * Phase 2: Review and edit generated proposal
 * 
 * EDIT MODE: All edits are deterministic, no re-analysis
 * REGENERATE: Explicit button with warning
 * CREATE: Validates before execution
 */

import { format } from 'date-fns';
import type { TaskSlots, ERNEResponse } from '../../hooks/useERNESlots';

interface ERNEProposalPhaseProps {
  slots: Partial<TaskSlots>;
  requiresQuestion?: boolean;
  question?: string;
  suggestions?: ERNEResponse['suggestions'];
  onEditSlot: (slotName: keyof TaskSlots, value: any) => void;
  onRegenerate: () => void;
  onCreateTask: () => void;
  isCreating: boolean;
  error: string | null;
  validation: { valid: boolean; error?: string };
}

export default function ERNEProposalPhase({
  slots,
  requiresQuestion,
  question,
  suggestions,
  onEditSlot,
  onRegenerate,
  onCreateTask,
  isCreating,
  error,
  validation,
}: ERNEProposalPhaseProps) {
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
        return 'bg-red-500';
      case 'high':
        return 'bg-orange-500';
      case 'low':
        return 'bg-slate-500';
      default:
        return 'bg-slate-600';
    }
  };

  const isFieldInvalid = (field: string) => {
    if (validation.valid) return false;
    return validation.error?.toLowerCase().includes(field.toLowerCase());
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xl font-semibold text-slate-100 mb-1">
              Here's what I've set up:
            </h3>
            <p className="text-sm text-slate-400">
              Review and edit as needed, then create the task.
            </p>
          </div>
          <div className={`px-3 py-1 ${getPriorityColor(slots.priority)} rounded-lg text-xs font-bold text-white uppercase`}>
            {slots.priority || 'Medium'}
          </div>
        </div>
      </div>

      {/* Main Fields Grid */}
      <div className="space-y-4 mb-6">
        {/* Title */}
        <div className={`bg-slate-800/50 rounded-lg p-4 border ${isFieldInvalid('title') ? 'border-red-500' : 'border-slate-700'}`}>
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
            Title {isFieldInvalid('title') && <span className="text-red-400">*Required</span>}
          </label>
          <input
            type="text"
            value={slots.title || ''}
            onChange={(e) => onEditSlot('title', e.target.value)}
            className="w-full bg-slate-950/50 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="Task title..."
          />
        </div>

        {/* Description */}
        <div className={`bg-slate-800/50 rounded-lg p-4 border ${isFieldInvalid('description') ? 'border-red-500' : 'border-slate-700'}`}>
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
            Description {isFieldInvalid('description') && <span className="text-red-400">*Required</span>}
          </label>
          <textarea
            value={slots.description || ''}
            onChange={(e) => onEditSlot('description', e.target.value)}
            className="w-full h-24 bg-slate-950/50 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            placeholder="Task description..."
          />
        </div>

        {/* Assignee & Due Date Row */}
        <div className="grid grid-cols-2 gap-4">
          {/* Assignee */}
          <div className={`bg-slate-800/50 rounded-lg p-4 border ${isFieldInvalid('assignee') ? 'border-red-500' : 'border-slate-700'}`}>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
              Assignee {isFieldInvalid('assignee') && <span className="text-red-400">*Required</span>}
            </label>
            <div className="flex items-center gap-2">
              {slots.assigneeName ? (
                <>
                  <div className="h-8 w-8 rounded-full bg-indigo-600 flex items-center justify-center text-white text-sm font-semibold">
                    {slots.assigneeName.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm text-slate-100">{slots.assigneeName}</div>
                    {suggestions?.assignee && suggestions.assignee.id === slots.assigneeId && (
                      <div className="text-xs text-indigo-400">
                        Suggested: {suggestions.assignee.reason}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-sm text-slate-500">No assignee set</div>
              )}
            </div>
          </div>

          {/* Due Date */}
          <div className={`bg-slate-800/50 rounded-lg p-4 border ${isFieldInvalid('due date') ? 'border-red-500' : 'border-slate-700'}`}>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
              Due Date {isFieldInvalid('due date') && <span className="text-red-400">*Required</span>}
            </label>
            <input
              type="date"
              value={slots.dueDate || ''}
              onChange={(e) => onEditSlot('dueDate', e.target.value)}
              className="w-full bg-slate-950/50 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {slots.dueDateAdjustment && (
              <div className="mt-2 text-xs text-amber-400 flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Adjusted from {formatDate(slots.dueDateAdjustment.original)} ({slots.dueDateAdjustment.reason})
              </div>
            )}
          </div>
        </div>

        {/* Project & Approval Row */}
        <div className="grid grid-cols-2 gap-4">
          {/* Project */}
          {slots.projectName && (
            <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
                Project
              </label>
              <div className="text-sm text-slate-100">{slots.projectName}</div>
            </div>
          )}

          {/* Approval Type */}
          <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
              Approval Type
            </label>
            <select
              value={slots.approvalType || '360'}
              onChange={(e) => onEditSlot('approvalType', e.target.value)}
              className="w-full bg-slate-950/50 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="360">360°</option>
              <option value="specific">Specific</option>
              <option value="predefined">Predefined</option>
              <option value="none">None</option>
            </select>
          </div>
        </div>

        {/* Checklist */}
        {slots.checklistItems && slots.checklistItems.length > 0 && (
          <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 block">
              Suggested Checklist ({slots.checklistItems.length} items)
            </label>
            <div className="space-y-2">
              {slots.checklistItems.map((item, index) => (
                <div key={index} className="flex items-start gap-3 group">
                  <div className="h-5 w-5 mt-0.5 rounded border border-slate-600 flex-shrink-0" />
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => {
                      const newItems = [...(slots.checklistItems || [])];
                      newItems[index] = { ...item, title: e.target.value };
                      onEditSlot('checklistItems', newItems);
                    }}
                    className="flex-1 bg-transparent border-none text-sm text-slate-300 focus:outline-none focus:text-slate-100"
                  />
                  <button
                    onClick={() => {
                      const newItems = slots.checklistItems?.filter((_, i) => i !== index);
                      onEditSlot('checklistItems', newItems);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-700 rounded text-slate-500 hover:text-red-400 transition-all"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Amount (if present) */}
        {slots.amount !== undefined && slots.amount !== null && (
          <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
              Amount
            </label>
            <div className="text-sm text-slate-100 font-mono">
              ₹{slots.amount.toLocaleString('en-IN')}
            </div>
          </div>
        )}
      </div>

      {/* Question (if AI needs clarification) */}
      {requiresQuestion && question && (
        <div className="mb-6 px-4 py-3 bg-amber-950/50 border border-amber-800 rounded-lg flex items-start gap-3">
          <svg className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div className="text-sm text-amber-200">{question}</div>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="mb-6 px-4 py-3 bg-red-950/50 border border-red-800 rounded-lg flex items-start gap-3">
          <svg className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div className="text-sm text-red-300">{error}</div>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between pt-6 border-t border-slate-700">
        {/* Secondary: Regenerate */}
        <button
          onClick={onRegenerate}
          disabled={isCreating}
          className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 border border-slate-700"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Regenerate
        </button>

        {/* Primary: Create Task */}
        <button
          onClick={onCreateTask}
          disabled={isCreating || !validation.valid}
          className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg"
        >
          {isCreating ? (
            <>
              <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Creating Task...
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Create Task
            </>
          )}
        </button>
      </div>

      {/* Validation Hint */}
      {!validation.valid && (
        <div className="mt-3 text-xs text-slate-500 text-right">
          {validation.error}
        </div>
      )}
    </div>
  );
}


