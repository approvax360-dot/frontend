/**
 * ERNE Creation Bar
 * Full-width top command bar for intelligent task creation
 * 
 * Design Philosophy:
 * - Command palette aesthetic
 * - Inline with workspace context
 * - Keyboard-first interaction
 * - Enterprise-grade, futuristic
 */

import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProjectStore } from '../../stores/projectStore';
import api from '../../services/api';
import { useERNESlots, type ERNEResponse } from '../../hooks/useERNESlots';
import ERNEProposalInline from './ERNEProposalInline';

interface ERNECreationBarProps {
  isActive: boolean;
  onClose: () => void;
}

export default function ERNECreationBar({ isActive, onClose }: ERNECreationBarProps) {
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
  const [showProposal, setShowProposal] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const parseTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-focus on activation
  useEffect(() => {
    if (isActive) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    } else {
      // Reset on close
      resetSlots();
      setInput('');
      setShowProposal(false);
    }
  }, [isActive, resetSlots]);

  // Cleanup timeout
  useEffect(() => {
    return () => {
      if (parseTimeoutRef.current) {
        clearTimeout(parseTimeoutRef.current);
      }
    };
  }, []);

  const handleInputChange = (value: string) => {
    setInput(value);

    if (value.trim().length < 3) {
      resetSlots();
      setShowProposal(false);
      return;
    }

    // Debounce parsing
    if (parseTimeoutRef.current) {
      clearTimeout(parseTimeoutRef.current);
    }

    parseTimeoutRef.current = setTimeout(async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await api.erne.parse(value, selectedProjectId, selectedFolderId);
        setSlotsFromResponse(response.data as ERNEResponse);
        setShowProposal(true);
      } catch (err: any) {
        console.error('ERNE parse error:', err);
        setError(err.response?.data?.error || 'Failed to parse input');
      } finally {
        setIsLoading(false);
      }
    }, 800);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      // Cmd/Ctrl+Enter to create
      if (slots.title) {
        handleCreateTask();
      }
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

      // Close and navigate
      onClose();
      navigate(`/tasks/${taskId}`);
    } catch (err: any) {
      console.error('ERNE create task error:', err);
      setError(err.response?.data?.error || 'Failed to create task');
    } finally {
      setIsCreating(false);
    }
  };

  if (!isActive) return null;

  return (
    <div className="fixed top-[64px] left-0 lg:left-[256px] right-0 z-40 bg-gradient-to-b from-slate-900 to-slate-800 border-b border-slate-700 shadow-2xl">
      {/* Input Bar */}
      <div className="px-6 py-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-3">
            {/* ERNE Indicator */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <div className="h-2 w-2 rounded-full bg-indigo-400 animate-pulse" />
              <span className="text-xs font-mono uppercase tracking-wider text-indigo-300">
                ERNE
              </span>
            </div>

            {/* Command Input */}
            <div className="flex-1 relative">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => handleInputChange(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Describe the task... (natural language)"
                className="w-full bg-slate-950/50 border border-slate-700 rounded-lg px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-mono"
              />
              {isLoading && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <div className="h-4 w-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 flex-shrink-0">
              {showProposal && slots.title && (
                <button
                  onClick={handleCreateTask}
                  disabled={isCreating || requiresQuestion && !slots.assigneeId}
                  className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isCreating ? (
                    <>
                      <div className="h-3 w-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <span>Create</span>
                      <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-xs bg-indigo-700 rounded border border-indigo-600">
                        ⌘↵
                      </kbd>
                    </>
                  )}
                </button>
              )}
              <button
                onClick={onClose}
                className="p-2.5 hover:bg-slate-700 text-slate-400 hover:text-slate-200 rounded-lg transition-colors"
                title="Close (Esc)"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Error Display */}
          {error && (
            <div className="mt-3 px-4 py-2 bg-red-950/50 border border-red-800 rounded-lg text-sm text-red-300">
              {error}
            </div>
          )}
        </div>
      </div>

      {/* Proposal Panel */}
      {showProposal && slots.title && (
        <ERNEProposalInline
          slots={slots}
          requiresQuestion={requiresQuestion}
          question={question}
          suggestions={suggestions}
          onCreateTask={handleCreateTask}
          isCreating={isCreating}
        />
      )}
    </div>
  );
}


