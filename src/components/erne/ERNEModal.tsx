/**
 * ERNE Modal — Controlled Task Creation
 * 
 * TWO-MODE SYSTEM:
 * 1. ANALYSIS MODE: Explicit generation via "Generate Task" button
 * 2. EDIT MODE: Deterministic updates, no re-analysis
 * 
 * NO live parsing. NO automatic re-generation.
 * User is ALWAYS in control.
 */

import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProjectStore } from '../../stores/projectStore';
import api from '../../services/api';
import type { TaskSlots, ERNEResponse } from '../../hooks/useERNESlots';
import ERNEInputPhase from './ERNEInputPhase';
import ERNEProposalPhase from './ERNEProposalPhase';

// ERNE operates in distinct phases
type ERNEPhase = 'input' | 'proposal' | 'creating';

// ERNE modes for slot updates
type ERNEMode = 'analysis' | 'edit';

interface ERNEModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ERNEModal({ isOpen, onClose }: ERNEModalProps) {
  const navigate = useNavigate();
  const { selectedProjectId, selectedFolderId } = useProjectStore();

  // Phase management
  const [phase, setPhase] = useState<ERNEPhase>('input');
  const [mode, setMode] = useState<ERNEMode>('analysis');

  // User input
  const [input, setInput] = useState('');
  
  // Generated proposal
  const [slots, setSlots] = useState<Partial<TaskSlots>>({});
  const [requiresQuestion, setRequiresQuestion] = useState(false);
  const [question, setQuestion] = useState<string | undefined>();
  const [suggestions, setSuggestions] = useState<ERNEResponse['suggestions']>();

  // Loading states
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset on close
  useEffect(() => {
    if (!isOpen) {
      resetState();
    }
  }, [isOpen]);

  const resetState = () => {
    setPhase('input');
    setMode('analysis');
    setInput('');
    setSlots({});
    setRequiresQuestion(false);
    setQuestion(undefined);
    setSuggestions(undefined);
    setError(null);
  };

  /**
   * ANALYSIS MODE: Generate complete proposal from input
   * Triggered ONLY by explicit "Generate Task" button
   */
  const handleGenerate = async () => {
    if (!input.trim() || input.trim().length < 3) {
      setError('Please describe the task you want to create');
      return;
    }

    setIsGenerating(true);
    setError(null);
    setMode('analysis');

    try {
      const response = await api.erne.parse(input, selectedProjectId, selectedFolderId);
      const data = response.data as ERNEResponse;

      // Lock the proposal
      setSlots(data.slots || {});
      setRequiresQuestion(data.requiresQuestion || false);
      setQuestion(data.question);
      setSuggestions(data.suggestions);

      // Move to proposal phase
      setPhase('proposal');
      setMode('edit'); // Switch to edit mode after generation
    } catch (err: any) {
      console.error('ERNE generation error:', err);
      setError(err.response?.data?.error || 'Failed to generate task proposal');
    } finally {
      setIsGenerating(false);
    }
  };

  /**
   * EDIT MODE: Update specific slots deterministically
   * NO AI analysis, instant updates
   */
  const handleEditSlot = (slotName: keyof TaskSlots, value: any) => {
    setSlots(prev => ({
      ...prev,
      [slotName]: value,
    }));
    setError(null);
  };

  /**
   * REGENERATE: Re-enter analysis mode (explicit only)
   * User must confirm destructive action
   */
  const handleRegenerate = async () => {
    if (!confirm('Regeneration will replace all current values. Continue?')) {
      return;
    }

    // Return to input phase but keep input text
    setPhase('input');
    setSlots({});
    setRequiresQuestion(false);
    setQuestion(undefined);
    setSuggestions(undefined);
    setError(null);
    
    // Auto-trigger generation with existing input
    setTimeout(() => handleGenerate(), 100);
  };

  /**
   * Validate proposal before creation
   */
  const validateProposal = (): { valid: boolean; error?: string } => {
    if (!slots.title?.trim()) {
      return { valid: false, error: 'Title is required' };
    }

    if (!slots.assigneeId) {
      return { valid: false, error: 'Assignee is required' };
    }

    if (!slots.dueDate) {
      return { valid: false, error: 'Due date is required' };
    }

    if (!slots.description?.trim()) {
      return { valid: false, error: 'Description is required' };
    }

    return { valid: true };
  };

  /**
   * CREATE TASK: Final execution
   */
  const handleCreateTask = async () => {
    // Validate
    const validation = validateProposal();
    if (!validation.valid) {
      setError(validation.error || 'Please complete all required fields');
      return;
    }

    setIsCreating(true);
    setPhase('creating');
    setError(null);

    try {
      const response = await api.erne.create(slots);
      const taskId = response.data.id;

      // Success - close and navigate
      onClose();
      navigate(`/tasks/${taskId}`);
    } catch (err: any) {
      console.error('ERNE create task error:', err);
      setError(err.response?.data?.error || 'Failed to create task');
      setPhase('proposal'); // Return to proposal on error
    } finally {
      setIsCreating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 transition-opacity"
        onClick={onClose}
      />

      {/* Centered Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div 
          className="bg-slate-900 rounded-xl shadow-2xl border border-slate-700 max-w-4xl w-full max-h-[90vh] overflow-hidden pointer-events-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700 bg-slate-800/50">
            <div className="flex items-center gap-3">
              <div className="h-2 w-2 rounded-full bg-indigo-400 animate-pulse" />
              <h2 className="text-lg font-semibold text-slate-100">ERNE Task Creation</h2>
              <span className="text-xs text-slate-500 font-mono uppercase tracking-wider">
                {phase === 'input' ? 'Phase 1: Input' : 
                 phase === 'proposal' ? 'Phase 2: Review' : 
                 'Phase 3: Creating'}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-700 text-slate-400 hover:text-slate-200 rounded-lg transition-colors"
              title="Close (Esc)"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Content */}
          <div className="overflow-y-auto max-h-[calc(90vh-80px)]">
            {phase === 'input' && (
              <ERNEInputPhase
                input={input}
                onInputChange={setInput}
                onGenerate={handleGenerate}
                isGenerating={isGenerating}
                error={error}
              />
            )}

            {(phase === 'proposal' || phase === 'creating') && (
              <ERNEProposalPhase
                slots={slots}
                requiresQuestion={requiresQuestion}
                question={question}
                suggestions={suggestions}
                onEditSlot={handleEditSlot}
                onRegenerate={handleRegenerate}
                onCreateTask={handleCreateTask}
                isCreating={isCreating}
                error={error}
                validation={validateProposal()}
              />
            )}
          </div>
        </div>
      </div>
    </>
  );
}


