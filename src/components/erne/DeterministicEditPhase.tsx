/**
 * Deterministic Edit Phase - Instant Field Editing
 * 
 * CONTRACT:
 * - ALL edits are instant (< 50ms)
 * - NO API calls on field changes
 * - NO AI involvement whatsoever
 * - Validation is local only
 * - Changes are deterministic and predictable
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

interface DeterministicEditPhaseProps {
  slots: TaskSlots;
  checklistSuggestions: Array<{ title: string; confidence: number }>;
  onChange: (field: keyof TaskSlots, value: any) => void;
  onRegenerate: () => void;
  onConfirm: (taskId: string) => void;
  sessionId: string;
}

export default function DeterministicEditPhase({
  slots,
  checklistSuggestions,
  onChange,
  onRegenerate,
  onConfirm,
  sessionId,
}: DeterministicEditPhaseProps) {
  const [localSlots, setLocalSlots] = useState<TaskSlots>(slots);
  const [selectedChecklist, setSelectedChecklist] = useState<string[]>(
    checklistSuggestions.filter(item => item.confidence >= 0.8).map(item => item.title)
  );
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // DETERMINISTIC: Instant local update, no API
  const handleFieldChange = (field: keyof TaskSlots, value: any) => {
    setLocalSlots(prev => ({
      ...prev,
      [field]: value,
    }));
    onChange(field, value);
  };

  const toggleChecklistItem = (item: string) => {
    setSelectedChecklist(prev =>
      prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item]
    );
  };

  // Validation (local only)
  const validate = (): { valid: boolean; error?: string } => {
    if (!localSlots.title?.trim()) {
      return { valid: false, error: 'Title is required' };
    }
    if (!localSlots.assigneeId) {
      return { valid: false, error: 'Assignee is required' };
    }
    if (!localSlots.dueDate) {
      return { valid: false, error: 'Due date is required' };
    }
    if (!localSlots.description?.trim()) {
      return { valid: false, error: 'Description is required' };
    }
    return { valid: true };
  };

  const validation = validate();

  const handleConfirm = async () => {
    if (!validation.valid) {
      setError(validation.error || 'Please complete all required fields');
      return;
    }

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

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-6">
        <h3 className="text-xl font-semibold text-slate-100 mb-1 flex items-center gap-2">
          <svg className="w-5 h-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
          Edit Task Details
        </h3>
        <p className="text-sm text-slate-400">
          Make changes to any field. Updates are instant.
        </p>
      </div>

      {/* Editable Fields */}
      <div className="space-y-4 mb-6">
        {/* Title */}
        <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
            Title {!localSlots.title?.trim() && <span className="text-red-400">*Required</span>}
          </label>
          <input
            type="text"
            value={localSlots.title || ''}
            onChange={(e) => handleFieldChange('title', e.target.value)}
            className="w-full bg-slate-950/50 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="Task title..."
          />
        </div>

        {/* Description */}
        <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
            Description {!localSlots.description?.trim() && <span className="text-red-400">*Required</span>}
          </label>
          <textarea
            value={localSlots.description || ''}
            onChange={(e) => handleFieldChange('description', e.target.value)}
            className="w-full h-24 bg-slate-950/50 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            placeholder="Task description..."
          />
        </div>

        {/* Due Date & Priority Row */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
              Due Date {!localSlots.dueDate && <span className="text-red-400">*Required</span>}
            </label>
            <input
              type="date"
              value={localSlots.dueDate || ''}
              onChange={(e) => handleFieldChange('dueDate', e.target.value)}
              className="w-full bg-slate-950/50 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {localSlots.dueDateAdjustment && (
              <div className="mt-2 text-xs text-slate-500">
                (Originally suggested: {format(new Date(localSlots.dueDateAdjustment.original), 'MMM d')})
              </div>
            )}
          </div>

          <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
              Priority
            </label>
            <select
              value={localSlots.priority || 'medium'}
              onChange={(e) => handleFieldChange('priority', e.target.value)}
              className="w-full bg-slate-950/50 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
        </div>

        {/* Approval Type */}
        <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
            Approval Type
          </label>
          <select
            value={localSlots.approvalType || '360'}
            onChange={(e) => handleFieldChange('approvalType', e.target.value)}
            className="w-full bg-slate-950/50 border border-slate-700 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="360">360°</option>
            <option value="specific">Specific</option>
            <option value="predefined">Predefined</option>
            <option value="none">None</option>
          </select>
        </div>

        {/* Checklist */}
        {checklistSuggestions.length > 0 && (
          <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 block">
              Checklist Items ({selectedChecklist.length} selected)
            </label>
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
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Read-only fields (for reference) */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-600">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 block">
              Assignee (from proposal)
            </label>
            <div className="text-sm text-slate-400">{localSlots.assigneeName || 'Not set'}</div>
          </div>

          {localSlots.projectName && (
            <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-600">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 block">
                Project (from proposal)
              </label>
              <div className="text-sm text-slate-400">{localSlots.projectName}</div>
            </div>
          )}
        </div>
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
        {/* Regenerate */}
        <button
          onClick={onRegenerate}
          disabled={isCreating}
          className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-400 text-sm font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 border border-slate-700"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Start Over
        </button>

        {/* Create Task */}
        <button
          onClick={handleConfirm}
          disabled={isCreating || !validation.valid}
          className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-sm font-semibold rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg shadow-emerald-500/25"
        >
          {isCreating ? (
            <>
              <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Creating...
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


