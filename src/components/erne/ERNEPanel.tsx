/**
 * ERNE Panel Component
 * Floating panel for natural language task creation
 */

import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProjectStore } from '../../stores/projectStore';
import api from '../../services/api';
import { useERNESlots, type ERNEResponse } from '../../hooks/useERNESlots';
import ERNEInput from './ERNEInput';
import ERNEProposal from './ERNEProposal';

interface ERNEPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ERNEPanel({ isOpen, onClose }: ERNEPanelProps) {
  const navigate = useNavigate();
  const { selectedProjectId, selectedFolderId } = useProjectStore();
  const {
    slots,
    isLoading,
    error,
    requiresQuestion,
    question,
    suggestions,
    updateSlots,
    resetSlots,
    setSlotsFromResponse,
    setIsLoading,
    setError,
  } = useERNESlots();

  const [input, setInput] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const parseTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose]);

  // Reset on close
  useEffect(() => {
    if (!isOpen) {
      resetSlots();
      setInput('');
    }
  }, [isOpen, resetSlots]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (parseTimeoutRef.current) {
        clearTimeout(parseTimeoutRef.current);
      }
    };
  }, []);

  // Auto-focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        const inputElement = document.querySelector('#erne-input') as HTMLTextAreaElement;
        if (inputElement) {
          inputElement.focus();
        }
      }, 100);
    }
  }, [isOpen]);

  const handleInputChange = (value: string) => {
    setInput(value);

    // Don't parse until user stops typing
    if (value.trim().length < 3) {
      resetSlots();
      return;
    }

    // Clear existing timeout
    if (parseTimeoutRef.current) {
      clearTimeout(parseTimeoutRef.current);
    }

    // Set new timeout - only parse after 800ms of no typing
    parseTimeoutRef.current = setTimeout(async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await api.erne.parse(value, selectedProjectId, selectedFolderId);
        setSlotsFromResponse(response.data as ERNEResponse);
      } catch (err: any) {
        console.error('ERNE parse error:', err);
        setError(err.response?.data?.error || 'Failed to parse input');
      } finally {
        setIsLoading(false);
      }
    }, 800); // Wait 800ms after user stops typing
  };

  const handleDeltaUpdate = async (deltaInput: string) => {
    // Parse the delta input
    setIsLoading(true);
    setError(null);

    try {
      const response = await api.erne.parse(deltaInput, selectedProjectId, selectedFolderId);
      const deltaSlots = response.data.slots as typeof slots;

      // Merge with existing slots (delta update)
      updateSlots(deltaSlots);
    } catch (err: any) {
      console.error('ERNE delta update error:', err);
      setError(err.response?.data?.error || 'Failed to update');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateTask = async () => {
    if (!slots.title) {
      setError('Title is required');
      return;
    }

    setIsCreating(true);
    setError(null);

    try {
      const response = await api.erne.create(slots);
      const taskId = response.data.id;

      // Close panel and navigate to task
      onClose();
      navigate(`/tasks/${taskId}`);
    } catch (err: any) {
      console.error('ERNE create task error:', err);
      setError(err.response?.data?.error || 'Failed to create task');
    } finally {
      setIsCreating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end p-4 pointer-events-none">
      <div
        ref={panelRef}
        className="w-full max-w-[420px] max-h-[600px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200/60 dark:border-slate-700/60 flex flex-col pointer-events-auto animate-slide-up"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">ERNE</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Natural language task creation</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close"
          >
            <svg className="w-5 h-5 text-slate-500 dark:text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          <ERNEInput
            value={input}
            onChange={handleInputChange}
            isLoading={isLoading}
            error={error}
          />

          {slots.title && (
            <ERNEProposal
              slots={slots}
              requiresQuestion={requiresQuestion}
              question={question}
              suggestions={suggestions}
              onDeltaUpdate={handleDeltaUpdate}
              onCreateTask={handleCreateTask}
              isCreating={isCreating}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// Add slide-up animation
const style = document.createElement('style');
style.textContent = `
  @keyframes slide-up {
    from {
      opacity: 0;
      transform: translateY(20px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  .animate-slide-up {
    animation: slide-up 0.2s ease-out;
  }
`;
if (!document.head.querySelector('#erne-styles')) {
  style.id = 'erne-styles';
  document.head.appendChild(style);
}

