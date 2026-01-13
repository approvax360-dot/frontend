/**
 * ERNE Proposal Inline Component
 * Full-field proposal display within creation bar
 * 
 * Shows ALL extracted/inferred fields including:
 * - Description
 * - Checklist items
 * - Holiday adjustments
 * - Inference reasoning
 */

import { format } from 'date-fns';
import type { TaskSlots } from '../../hooks/useERNESlots';

interface ERNEProposalInlineProps {
  slots: Partial<TaskSlots>;
  requiresQuestion?: boolean;
  question?: string;
  suggestions?: {
    assignee?: { id: string; name: string; reason: string };
  };
  onCreateTask: () => void;
  isCreating: boolean;
}

export default function ERNEProposalInline({
  slots,
  requiresQuestion,
  question,
  suggestions,
  onCreateTask,
  isCreating,
}: ERNEProposalInlineProps) {
  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return null;
    try {
      const date = new Date(dateStr);
      return format(date, 'EEE, MMM d, yyyy');
    } catch {
      return dateStr;
    }
  };

  const getPriorityIndicator = (priority?: string) => {
    switch (priority) {
      case 'urgent':
        return { color: 'bg-red-500', label: 'URGENT' };
      case 'high':
        return { color: 'bg-orange-500', label: 'HIGH' };
      case 'low':
        return { color: 'bg-slate-500', label: 'LOW' };
      default:
        return { color: 'bg-slate-600', label: 'MEDIUM' };
    }
  };

  const priority = getPriorityIndicator(slots.priority);

  return (
    <div className="border-t border-slate-700 bg-slate-900/50 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-6 py-5">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <h3 className="text-sm font-semibold text-slate-200">Here's what I've set up:</h3>
          </div>
          <div className={`px-2 py-1 ${priority.color} rounded text-xs font-bold text-white`}>
            {priority.label}
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Left Column - Core Fields */}
          <div className="space-y-3">
            {/* Title */}
            <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
              <div className="text-xs text-slate-500 mb-1">Title</div>
              <div className="text-sm font-semibold text-slate-100">{slots.title}</div>
            </div>

            {/* Description */}
            {slots.description && (
              <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
                <div className="text-xs text-slate-500 mb-1">Description</div>
                <div className="text-sm text-slate-300">{slots.description}</div>
              </div>
            )}

            {/* Assignee */}
            <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
              <div className="text-xs text-slate-500 mb-1">Assignee</div>
              <div className="flex items-center gap-2">
                <div className="h-6 w-6 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xs font-semibold">
                  {slots.assigneeName?.charAt(0).toUpperCase()}
                </div>
                <span className="text-sm text-slate-100">{slots.assigneeName || 'Not assigned'}</span>
                {suggestions?.assignee && suggestions.assignee.id === slots.assigneeId && (
                  <span className="text-xs text-indigo-400 bg-indigo-950/50 px-2 py-0.5 rounded">
                    suggested: {suggestions.assignee.reason}
                  </span>
                )}
              </div>
            </div>

            {/* Due Date */}
            {slots.dueDate && (
              <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
                <div className="text-xs text-slate-500 mb-1">Due Date</div>
                <div className="text-sm text-slate-100">
                  {formatDate(slots.dueDate)}
                  {slots.dueDateAdjustment && (
                    <div className="mt-1 text-xs text-amber-400 flex items-center gap-1">
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Adjusted from {formatDate(slots.dueDateAdjustment.original)} ({slots.dueDateAdjustment.reason})
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Context & Checklist */}
          <div className="space-y-3">
            {/* Project & Approval */}
            <div className="grid grid-cols-2 gap-3">
              {slots.projectName && (
                <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
                  <div className="text-xs text-slate-500 mb-1">Project</div>
                  <div className="text-sm text-slate-100">{slots.projectName}</div>
                </div>
              )}
              {slots.approvalType && (
                <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
                  <div className="text-xs text-slate-500 mb-1">Approval</div>
                  <div className="text-sm text-slate-100">
                    {slots.approvalType === '360' ? '360°' : slots.approvalType}
                  </div>
                </div>
              )}
            </div>

            {/* Checklist */}
            {slots.checklistItems && slots.checklistItems.length > 0 && (
              <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs text-slate-500">Suggested Checklist</div>
                  <div className="text-xs text-indigo-400">{slots.checklistItems.length} items</div>
                </div>
                <div className="space-y-1.5">
                  {slots.checklistItems.map((item, index) => (
                    <div key={index} className="flex items-start gap-2 text-sm text-slate-300">
                      <div className="h-4 w-4 mt-0.5 rounded border border-slate-600 flex-shrink-0" />
                      <span>{item.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Amount (if present) */}
            {slots.amount && (
              <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
                <div className="text-xs text-slate-500 mb-1">Amount</div>
                <div className="text-sm text-slate-100 font-mono">
                  ₹{slots.amount.toLocaleString('en-IN')}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Question (if needed) */}
        {requiresQuestion && question && (
          <div className="mt-4 px-4 py-3 bg-amber-950/50 border border-amber-800 rounded-lg flex items-start gap-3">
            <svg className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <div className="text-sm font-medium text-amber-200">{question}</div>
              <div className="text-xs text-amber-400 mt-1">Update your input or provide the missing information.</div>
            </div>
          </div>
        )}

        {/* Footer Hint */}
        <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
          <div>Confirm to create, or modify your input to adjust.</div>
          <div className="flex items-center gap-3">
            <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded font-mono">⌘↵</kbd>
            <span>to create</span>
            <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded font-mono">Esc</kbd>
            <span>to cancel</span>
          </div>
        </div>
      </div>
    </div>
  );
}


