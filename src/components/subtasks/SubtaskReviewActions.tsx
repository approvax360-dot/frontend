import React, { useState } from 'react';
import { approveSubtask, requestSubtaskChanges } from '../../services/subtaskReviewApi';

interface SubtaskReviewActionsProps {
  subtaskId: string;
  subtaskTitle: string;
  onReviewComplete: () => void;
  className?: string;
}

export const SubtaskReviewActions: React.FC<SubtaskReviewActionsProps> = ({
  subtaskId,
  subtaskTitle,
  onReviewComplete,
  className = '',
}) => {
  const [showRequestChanges, setShowRequestChanges] = useState(false);
  const [comments, setComments] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleApprove = async (withComments = false) => {
    const confirmed = window.confirm(
      `Approve subtask "${subtaskTitle}"? This will finalize the review decision.`
    );
    if (!confirmed) return;

    try {
      setLoading(true);
      setError('');
      await approveSubtask(subtaskId, withComments ? comments : undefined);
      alert('✅ Subtask approved successfully!');
      onReviewComplete();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to approve subtask');
      alert(`⚠️ ${err.response?.data?.error || 'Failed to approve subtask'}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestChanges = async () => {
    if (!comments.trim()) {
      setError('Please provide feedback for the requested changes');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await requestSubtaskChanges(subtaskId, comments);
      alert('✅ Changes requested successfully. Assignee has been notified.');
      onReviewComplete();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to request changes');
      alert(`⚠️ ${err.response?.data?.error || 'Failed to request changes'}`);
    } finally {
      setLoading(false);
    }
  };

  if (showRequestChanges) {
    return (
      <div className={`rounded-lg border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-900/20 p-4 ${className}`}>
        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
          Request Changes - {subtaskTitle}
        </h4>
        
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              What needs to be changed? *
            </label>
            <textarea
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Describe the changes needed (required)..."
              className="w-full rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
              rows={4}
              disabled={loading}
            />
          </div>

          {error && (
            <div className="text-xs text-red-600 dark:text-red-400">{error}</div>
          )}

          <div className="flex gap-2">
            <button
              onClick={handleRequestChanges}
              disabled={loading || !comments.trim()}
              className="flex-1 rounded-md bg-orange-600 px-3 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {loading ? 'Sending...' : 'Send Feedback'}
            </button>
            <button
              onClick={() => {
                setShowRequestChanges(false);
                setComments('');
                setError('');
              }}
              disabled={loading}
              className="px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      <button
        onClick={() => handleApprove(false)}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-md bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
        {loading ? 'Approving...' : 'Approve'}
      </button>

      <button
        onClick={() => setShowRequestChanges(true)}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-md bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
        {loading ? 'Processing...' : 'Request Changes'}
      </button>

      {error && (
        <div className="w-full text-sm text-red-600 dark:text-red-400">{error}</div>
      )}
    </div>
  );
};
