/**
 * ERNE Hybrid - Conversational + Controlled Task Creation
 * 
 * SYSTEM CONTRACT:
 * - Three distinct modes: CONVERSATIONAL, LOCKED_PROPOSAL, DETERMINISTIC
 * - Mode transitions are explicit and user-triggered only
 * - AI fires ONLY in CONVERSATIONAL mode on explicit button click
 * - History is immutable (append-only)
 * - Session cleanup on close
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProjectStore } from '../../stores/projectStore';
import ConversationalPhase from './ConversationalPhase';
import ProposalReviewPhase from './ProposalReviewPhase';
import DeterministicEditPhase from './DeterministicEditPhase';

type SystemMode = 'CONVERSATIONAL' | 'LOCKED_PROPOSAL' | 'DETERMINISTIC';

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

interface ERNEHybridProps {
  isOpen: boolean;
  onClose: () => void;
}

// MODE TRANSITION VALIDATION
const ALLOWED_TRANSITIONS: Record<SystemMode, SystemMode[]> = {
  CONVERSATIONAL: ['LOCKED_PROPOSAL'],
  LOCKED_PROPOSAL: ['DETERMINISTIC', 'CONVERSATIONAL'],
  DETERMINISTIC: ['CONVERSATIONAL'],
};

function validateTransition(from: SystemMode, to: SystemMode): void {
  if (!ALLOWED_TRANSITIONS[from].includes(to)) {
    throw new Error(`FORBIDDEN TRANSITION: ${from} → ${to}`);
  }
}

export default function ERNEHybrid({ isOpen, onClose }: ERNEHybridProps) {
  const navigate = useNavigate();
  const { selectedProjectId, selectedFolderId } = useProjectStore();

  // Mode state
  const [mode, setMode] = useState<SystemMode>('CONVERSATIONAL');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [slots, setSlots] = useState<TaskSlots | null>(null);
  const [conversationHistory, setConversationHistory] = useState<
    Array<{ role: 'user' | 'assistant'; content: string }>
  >([]);
  const [checklistSuggestions, setChecklistSuggestions] = useState<
    Array<{ title: string; confidence: number }>
  >([]);

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setMode('CONVERSATIONAL');
      setSessionId(null);
      setSlots(null);
      setConversationHistory([]);
      setChecklistSuggestions([]);
    }
  }, [isOpen]);

  // MODE TRANSITION FUNCTIONS (Explicit Only)

  const enterLockProposal = (
    newSlots: TaskSlots,
    newSessionId: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }>,
    suggestions?: Array<{ title: string; confidence: number }>
  ) => {
    validateTransition(mode, 'LOCKED_PROPOSAL');
    console.log('[ERNE] Transition: CONVERSATIONAL → LOCKED_PROPOSAL');
    
    setMode('LOCKED_PROPOSAL');
    setSessionId(newSessionId);
    setSlots(newSlots);
    setConversationHistory(history);
    setChecklistSuggestions(suggestions || []);
  };

  const enterDeterministic = () => {
    validateTransition(mode, 'DETERMINISTIC');
    console.log('[ERNE] Transition: LOCKED_PROPOSAL → DETERMINISTIC');
    
    setMode('DETERMINISTIC');
  };

  const enterConversational = () => {
    // Confirmation for regeneration
    const confirmed = confirm(
      'Regeneration will replace all current values and start over. Continue?'
    );
    
    if (!confirmed) return;
    
    validateTransition(mode, 'CONVERSATIONAL');
    console.log('[ERNE] Transition:', mode, '→ CONVERSATIONAL (regenerate)');
    
    // Reset to fresh state
    setMode('CONVERSATIONAL');
    setSessionId(null);
    setSlots(null);
    setConversationHistory([]);
    setChecklistSuggestions([]);
  };

  const handleTaskCreated = (taskId: string) => {
    console.log('[ERNE] Task created:', taskId);
    onClose();
    navigate(`/tasks/${taskId}`);
  };

  const handleSlotEdit = (field: keyof TaskSlots, value: any) => {
    // DETERMINISTIC: Instant local update, no AI
    setSlots(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700 bg-slate-800/50 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-2 w-2 rounded-full bg-indigo-400 animate-pulse" />
            <h2 className="text-lg font-semibold text-slate-100">ERNE Task Creation</h2>
            <span className="text-xs text-slate-500 font-mono uppercase tracking-wider">
              {mode === 'CONVERSATIONAL' ? 'Phase 1: Conversation' :
               mode === 'LOCKED_PROPOSAL' ? 'Phase 2: Review' :
               'Phase 3: Edit'}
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

        {/* Content - Single phase visible at a time */}
        <div className="flex-1 overflow-y-auto">
          {mode === 'CONVERSATIONAL' && (
            <ConversationalPhase
              sessionId={sessionId}
              history={conversationHistory}
              selectedProjectId={selectedProjectId}
              selectedFolderId={selectedFolderId}
              onProposalReady={enterLockProposal}
            />
          )}

          {mode === 'LOCKED_PROPOSAL' && slots && (
            <ProposalReviewPhase
              slots={slots}
              checklistSuggestions={checklistSuggestions}
              onEdit={enterDeterministic}
              onRegenerate={enterConversational}
              onConfirm={handleTaskCreated}
              sessionId={sessionId!}
            />
          )}

          {mode === 'DETERMINISTIC' && slots && (
            <DeterministicEditPhase
              slots={slots}
              checklistSuggestions={checklistSuggestions}
              onChange={handleSlotEdit}
              onRegenerate={enterConversational}
              onConfirm={handleTaskCreated}
              sessionId={sessionId!}
            />
          )}
        </div>
      </div>
    </div>
  );
}


