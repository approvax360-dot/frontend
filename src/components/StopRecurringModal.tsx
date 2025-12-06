import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface StopRecurringModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
  isLoading?: boolean;
  incompleteChildrenCount?: number;
}

export default function StopRecurringModal({
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
  incompleteChildrenCount = 0,
}: StopRecurringModalProps) {
  const [reason, setReason] = useState('');

  // Reset reason when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setReason('');
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onConfirm(reason.trim());
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-800 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/20">
            <svg
              className="h-5 w-5 text-rose-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
              />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-slate-100">Stop Recurring Task</h3>
        </div>

        <p className="mb-4 text-sm text-slate-400">
          This will prevent future instances from being created. Existing instances will remain active.
        </p>

        {incompleteChildrenCount > 0 && (
          <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
            <p className="text-sm text-amber-200">
              <strong>{incompleteChildrenCount}</strong> incomplete child task(s) will remain active.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="stop-reason"
              className="block text-sm font-medium text-slate-300 mb-2"
            >
              Reason for Stopping <span className="text-slate-500">(optional)</span>
            </label>
            <textarea
              id="stop-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Process changed, no longer needed, workflow updated..."
              rows={4}
              className="w-full rounded-lg border border-slate-600 bg-slate-900/50 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20 transition-colors resize-none"
              autoFocus
              disabled={isLoading}
            />
            <p className="mt-1 text-xs text-slate-500">
              {reason.length} characters
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="rounded-lg border border-slate-600 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-600 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Stopping...' : 'Stop Recurrence'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
