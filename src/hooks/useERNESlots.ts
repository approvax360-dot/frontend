/**
 * ERNE Slots Hook
 * Manages task slot state with delta updates
 */

import { useState, useCallback } from 'react';

export interface TaskSlots {
  title: string;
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

export interface ERNEResponse {
  slots: TaskSlots;
  confidence: 'high' | 'medium' | 'low';
  requiresQuestion?: boolean;
  question?: string;
  suggestions?: {
    assignee?: { id: string; name: string; reason: string };
  };
}

export function useERNESlots() {
  const [slots, setSlots] = useState<Partial<TaskSlots>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requiresQuestion, setRequiresQuestion] = useState(false);
  const [question, setQuestion] = useState<string | undefined>();
  const [suggestions, setSuggestions] = useState<ERNEResponse['suggestions']>();

  /**
   * Update slots with delta (only update mentioned fields)
   */
  const updateSlots = useCallback((delta: Partial<TaskSlots>) => {
    setSlots(prev => ({
      ...prev,
      ...delta,
    }));
  }, []);

  /**
   * Reset slots to empty state
   */
  const resetSlots = useCallback(() => {
    setSlots({});
    setError(null);
    setRequiresQuestion(false);
    setQuestion(undefined);
    setSuggestions(undefined);
  }, []);

  /**
   * Set slots from ERNE response
   */
  const setSlotsFromResponse = useCallback((response: ERNEResponse) => {
    setSlots(response.slots);
    setRequiresQuestion(response.requiresQuestion || false);
    setQuestion(response.question);
    setSuggestions(response.suggestions);
  }, []);

  return {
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
  };
}

