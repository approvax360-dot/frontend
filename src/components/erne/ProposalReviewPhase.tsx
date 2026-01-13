/**
 * Proposal Review Phase - Locked Proposal Display
 * 
 * CONTRACT:
 * - All fields are READ-ONLY (locked from AI changes)
 * - NO AI fires on any interaction
 * - User can: Edit (enters DETERMINISTIC), Regenerate (enters CONVERSATIONAL), or Confirm
 * - Complete field visibility (description, checklist, adjustments)
 */

import { useState } from 'react';
import { format } from 'date-fns';
import api from '../../services/api';

interface TaskSlots {
  title?: string;
  description?: string;
  assigneeId?: string | null;
  assigneeName?: string;
  dueDate?: string | null;
  dueDateAdjustment?: {
    original: string;
    adjusted: string;
    reason: string;
  };
  projectId?: string | null;
  projectName?: string;
  approvalType?: '360' | 'specific' | 'predefined' | 'none';
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  departmentId?: string | null;
  amount?: number | null;
  folderId?: string | null;
  checklistItems?: Array<{ title: string; assigneeId?: string }>;
}

interface ProposalReviewPhaseProps {
  slots: TaskSlots;
  checklistSuggestions: Array<{ title: string; confidence: number }>;
  onEdit: () => void;
  onRegenerate: () => void;
  onConfirm: (taskId: string) => void;
  sessionId: string;
}

export default function ProposalReviewPhase({
  slots,
  checklistSuggestions,
  onEdit,
  onRegenerate,
  onConfirm,
  sessionId,
}: ProposalReviewPhaseProps) {
  const [selectedChecklist, setSelectedChecklist] = useState<string[]>(
    checklistSuggestions.filter(item => item.confidence >= 0.8).map(item => item.title)
  );
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return null;
    try {
      const date = new Date(dateStr);
      return format(date, 'EEE, MMM d, yyyy');
    } catch {
      return dateStr;
    }
  };

  const getPriorityConfig = (priority?: string) => {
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

  const toggleChecklistItem = (item: string) => {
    setSelectedChecklist(prev =>
      prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item]
    );
  };

  const handleConfirm = async () => {
    setIsCreating(true);
    setError(null);

    try {
      const checklistItems = selectedChecklist.map(title => ({
        title,
        assigneeId: undefined,
      }));

      const response = await api.erne.confirmConversational(sessionId, checklistItems);
      onConfirm(response.data.id);
    } catch (err: any) {
      console.error('[ERNE] Confirmation error:', err);
      setError(err.response?.data?.error || 'Failed to create task. Please try again.');
      setIsCreating(false);
    }
  };

  const priority = getPriorityConfig(slots.priority);

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-xl font-semibold text-slate-100 mb-1 flex items-center gap-2">
            <svg className="w-5 h-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            Here's what I've set up:
          </h3>
          <p className="text-sm text-slate-400">
            Review the details below, or edit as needed.
          </p>
        </div>
        <div className={`px-3 py-1 ${priority.color} rounded-lg text-xs font-bold text-white uppercase`}>
          {priority.label}
        </div>
      </div>

      {/* Fields Grid (READ-ONLY) */}
      <div className="space-y-4 mb-6">
        {/* Title */}
        <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Title
          </div>
          <div className="text-base font-semibold text-slate-100">{slots.title}</div>
        </div>

        {/* Description */}
        {slots.description && (
          <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Description
            </div>
            <div className="text-sm text-slate-300 whitespace-pre-wrap">{slots.description}</div>
          </div>
        )}

        {/* Assignee & Due Date Row */}
        <div className="grid grid-cols-2 gap-4">
          {/* Assignee */}
          <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Assignee
            </div>
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-indigo-600 flex items-center justify-center text-white text-sm font-semibold">
                {slots.assigneeName?.charAt(0).toUpperCase() || '?'}
              </div>
              <span className="text-sm text-slate-100">{slots.assigneeName || 'Not assigned'}</span>
            </div>
          </div>

          {/* Due Date */}
          <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Due Date
            </div>
            <div className="text-sm text-slate-100">
              {formatDate(slots.dueDate) || 'Not set'}
            </div>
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
          {slots.projectName && (
            <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Project
              </div>
              <div className="text-sm text-slate-100">{slots.projectName}</div>
            </div>
          )}

          <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Approval Type
            </div>
            <div className="text-sm text-slate-100">
              {slots.approvalType === '360' ? '360°' : slots.approvalType || '360°'}
            </div>
          </div>
        </div>

        {/* Checklist Suggestions */}
        {checklistSuggestions.length > 0 && (
          <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Suggested Checklist (Optional)
              </div>
              <div className="text-xs text-emerald-400">
                {selectedChecklist.length} of {checklistSuggestions.length} selected
              </div>
            </div>
            <div className="space-y-2">
              {checklistSuggestions.map((item, idx) => (
                <label
                  key={idx}
                  className="flex items-center gap-3 cursor-pointer hover:bg-slate-700/30 p-2 rounded transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={selectedChecklist.includes(item.title)}
                    onChange={() => toggleChecklistItem(item.title)}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-emerald-500 focus:ring-emerald-500 focus:ring-offset-0"
                  />
                  <span className="text-sm text-slate-300 flex-1">{item.title}</span>
                  {item.confidence >= 0.9 && (
                    <span className="text-xs text-emerald-500 font-medium">High confidence</span>
                  )}
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Amount (if present) */}
        {slots.amount && (
          <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Amount
            </div>
            <div className="text-sm text-slate-100 font-mono">
              ₹{slots.amount.toLocaleString('en-IN')}
            </div>
          </div>
        )}
      </div>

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
        <div className="flex items-center gap-3">
          {/* Edit Button */}
          <button
            onClick={onEdit}
            disabled={isCreating}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 border border-slate-700"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            Edit Fields
          </button>

          {/* Regenerate Button */}
          <button
            onClick={onRegenerate}
            disabled={isCreating}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-400 text-sm font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 border border-slate-700"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Regenerate
          </button>
        </div>

        {/* Confirm Button */}
        <button
          onClick={handleConfirm}
          disabled={isCreating}
          className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-sm font-semibold rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg shadow-emerald-500/25"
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
              Confirm & Create
            </>
          )}
        </button>
      </div>

      {/* Hint */}
      <div className="mt-4 text-xs text-slate-500 text-center">
        Review the details above. Click "Edit Fields" to make changes, or "Confirm & Create" to proceed.
      </div>
    </div>
  );
}


