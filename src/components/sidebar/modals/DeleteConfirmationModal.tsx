import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

interface DeleteConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  itemName: string;
  impactInfo?: {
    tasksCount?: number;
    foldersCount?: number;
  };
  isDeleting?: boolean;
}

const DeleteConfirmationModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  itemName,
  impactInfo,
  isDeleting = false,
}: DeleteConfirmationModalProps) => {
  const [typed, setTyped] = useState('');
  const expected = itemName.trim().length > 0 && itemName.trim().length <= 60 ? itemName.trim() : 'DELETE';
  const matches = typed.trim() === expected;

  useEffect(() => {
    if (isOpen) setTyped('');
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl dark:bg-slate-800">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-900/30">
              <svg
                className="h-6 w-6 text-rose-600 dark:text-rose-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {title}
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {message}
            </p>
            <div className="mt-3 rounded-md bg-slate-50 p-3 dark:bg-slate-900/50">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {itemName}
              </p>
              {impactInfo && (
                <div className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                  {impactInfo.tasksCount !== undefined && (
                    <p>
                      • {impactInfo.tasksCount} task{impactInfo.tasksCount !== 1 ? 's' : ''} will be affected
                    </p>
                  )}
                  {impactInfo.foldersCount !== undefined && (
                    <p>
                      • {impactInfo.foldersCount} folder{impactInfo.foldersCount !== 1 ? 's' : ''} will be affected
                    </p>
                  )}
                </div>
              )}
            </div>
            <p className="mt-4 text-sm font-medium text-rose-600 dark:text-rose-400">
              This action cannot be undone.
            </p>
            <label className="mt-4 block text-sm text-slate-700 dark:text-slate-300">
              To confirm, type{' '}
              <span className="rounded bg-slate-100 px-1 font-mono font-semibold text-slate-900 dark:bg-slate-700 dark:text-slate-100">
                {expected}
              </span>{' '}
              below
              <input
                autoFocus
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                onPaste={(e) => e.preventDefault()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && matches && !isDeleting) onConfirm();
                  if (e.key === 'Escape' && !isDeleting) onClose();
                }}
                disabled={isDeleting}
                autoComplete="off"
                spellCheck={false}
                className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none focus:ring-1 focus:ring-rose-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="flex-1 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting || !matches}
            className="flex-1 rounded-md bg-rose-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-rose-500 dark:hover:bg-rose-600"
          >
            {isDeleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default DeleteConfirmationModal;

