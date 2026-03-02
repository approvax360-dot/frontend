import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { format as formatDate } from 'date-fns';
import api from '../../services/api';
import { useProjectStore } from '../../stores/projectStore';
import { useERNEVoice } from '../../hooks/useERNEVoice';

interface ERNEChatCreatorProps {
  isOpen: boolean;
  onClose: () => void;
  onTaskCreated: (taskId: string) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

/**
 * TaskFlow-style ERNE UI
 *
 * UX CONTRACT:
 * - One persistent input at bottom (always available)
 * - Voice input appends text, never auto-submits, never triggers AI
 * - AI runs ONLY on explicit "Process Input" click or Enter
 * - When canProceed=true, user can still type modifications in the same input box
 * - Checklist selection is optional and visible when ready
 */
const ERNEChatCreator: React.FC<ERNEChatCreatorProps> = ({ isOpen, onClose, onTaskCreated }) => {
  const { selectedProjectId, selectedFolderId } = useProjectStore();
  const { isVoiceEnabled, isSpeaking, speak, stop, toggleVoice } = useERNEVoice(true);

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const [summary, setSummary] = useState<string>('');
  const [question, setQuestion] = useState<string | null>(null);
  const [canProceed, setCanProceed] = useState(false);
  const [slots, setSlots] = useState<any>(null);

  const [checklistSuggestions, setChecklistSuggestions] = useState<Array<{ title: string; confidence: number }>>(
    []
  );
  const [selectedChecklistItems, setSelectedChecklistItems] = useState<string[]>([]);

  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Array<{ code: string; message: string; field?: string; recoverable: boolean }>>([]);
  const [warnings, setWarnings] = useState<Array<{ code: string; message: string; field?: string }>>([]);
  
  const [changeInput, setChangeInput] = useState('');
  const [isApplyingChanges, setIsApplyingChanges] = useState(false);
  const [showChangeConfirm, setShowChangeConfirm] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialize Speech Recognition (TaskFlow style)
  useEffect(() => {
    if (!isOpen) return;

    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition =
        (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        // CONTRACT: append only, never submit
        setInput((prev) => prev + (prev ? ' ' : '') + transcript);
        setIsListening(false);
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setError('Microphone permission denied. Please enable microphone access.');
        } else if (event.error === 'no-speech') {
          setError('No speech detected. Please try again.');
        } else {
          setError('Speech recognition failed. Please try again.');
        }
      };

      recognition.onend = () => setIsListening(false);
      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) recognitionRef.current.stop();
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const addMessage = (role: 'user' | 'assistant', content: string) => {
    setMessages((prev) => [...prev, { id: `${Date.now()}-${role}`, role, content, timestamp: Date.now() }]);
  };

  const startListening = () => {
    if (!recognitionRef.current) {
      setError('Speech recognition is not supported in your browser. Please use Chrome or Edge.');
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    setError(null);
    setIsListening(true);
    try {
      recognitionRef.current.start();
    } catch {
      setIsListening(false);
      setError('Failed to start voice input.');
    }
  };

  const resetState = () => {
    setInput('');
    setIsLoading(false);
    setSessionId(null);
    setSummary('');
    setQuestion(null);
    setCanProceed(false);
    setSlots(null);
    setChecklistSuggestions([]);
    setSelectedChecklistItems([]);
    setIsListening(false);
    setError(null);
    setChangeInput('');
    setIsApplyingChanges(false);
    setShowChangeConfirm(false);
    setMessages([]);
    stop();
  };

  const handleClose = () => {
    // Don't close if confirmation dialog is open
    if (showChangeConfirm) {
      setShowChangeConfirm(false);
      return;
    }
    
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    stop();
    resetState();
    onClose();
  };

  // AI can fire ONLY here (explicit)
  const processInput = async (currentInput: string) => {
    if (!currentInput.trim() && !sessionId) {
      setError('Please enter or speak a task description.');
      return;
    }

    addMessage('user', currentInput.trim());
    setIsLoading(true);
    setError(null);
    setErrors([]);
    setWarnings([]);

    try {
      const response = await api.erne.processConversational(
        currentInput.trim(),
        sessionId,
        selectedProjectId,
        selectedFolderId
      );

      const data = response.data;
      if (data.sessionId) {
        setSessionId(data.sessionId);
      }

      setSlots(data.slots || null);
      setSummary(data.summary || '');
      setQuestion(data.question || null);
      setCanProceed(Boolean(data.canProceed));
      
      setErrors(data.errors || []);
      setWarnings(data.warnings || []);
      
      if (data.errors && data.errors.length > 0) {
        setError(null);
      }

      const rawSuggestions = data.checklistSuggestions || [];
      const suggestions: Array<{ title: string; confidence: number }> = rawSuggestions.map((item: any) => ({
        title: typeof item === 'string' ? item : item.title || '',
        confidence: item.confidence || 0.7,
      }));
      setChecklistSuggestions(suggestions);

      const preselected = suggestions
        .filter((s) => (s.confidence || 0.7) >= 0.8)
        .map((s) => s.title);
      setSelectedChecklistItems((prev) => (prev.length === 0 ? preselected : prev));

      // Build assistant reply for chat history
      const assistantParts: string[] = [];
      if (data.summary) assistantParts.push(data.summary);
      if (data.question) assistantParts.push(data.question);
      if (!data.summary && !data.question && data.canProceed) assistantParts.push('Ready to create task. Review the details and confirm.');
      if (assistantParts.length > 0) {
        const assistantReply = assistantParts.join('\n\n');
        addMessage('assistant', assistantReply);

        const spokenReply = data.question
          ? data.question
          : data.canProceed
            ? `I have prepared your task proposal${data.slots?.title?.value ? ` for ${data.slots.title.value}` : ''}. Please review and confirm.`
            : 'I have updated the task details.';
        void speak(spokenReply);
      }

      setInput('');
    } catch (err: any) {
      console.error('[ERNE] Process input error:', err);
      const errorMessage = err.response?.data?.error || err.response?.data?.message || err.message || 'Failed to process task. Please try again.';
      setError(errorMessage);
      addMessage('assistant', `Error: ${errorMessage}`);
      void speak('I hit an issue while processing your request. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = () => {
    if (!input.trim() || isLoading) return;
    processInput(input);
  };

  const handleApplyChanges = async () => {
    if (!changeInput.trim() || !sessionId || isLoading) return;

    addMessage('user', `Change: ${changeInput.trim()}`);
    setIsApplyingChanges(true);
    setError(null);
    setErrors([]);
    setWarnings([]);
    setShowChangeConfirm(false);

    try {
      const response = await api.erne.processConversational(
        `CHANGE REQUEST: ${changeInput.trim()}`,
        sessionId,
        selectedProjectId,
        selectedFolderId
      );

      const data = response.data;
      
      if (data.sessionId) {
        setSessionId(data.sessionId);
      }
      
      setSlots(data.slots || null);
      setSummary(data.summary || '');
      setQuestion(data.question || null);
      
      setErrors(data.errors || []);
      setWarnings(data.warnings || []);
      
      setCanProceed(Boolean(data.canProceed !== false));

      const rawSuggestions = data.checklistSuggestions || [];
      const suggestions: Array<{ title: string; confidence: number }> = rawSuggestions.map((item: any) => ({
        title: typeof item === 'string' ? item : item.title || '',
        confidence: item.confidence || 0.7,
      }));
      setChecklistSuggestions(suggestions);

      const preselected = suggestions
        .filter((s) => (s.confidence || 0.7) >= 0.8)
        .map((s) => s.title);
      if (preselected.length > 0) {
        setSelectedChecklistItems(preselected);
      }

      // Push updated summary to chat
      if (data.summary) {
        addMessage('assistant', `Updated proposal:\n${data.summary}`);
        void speak(data.question || 'Proposal updated. Please review the changes.');
      }

      setChangeInput('');
    } catch (err: any) {
      const msg = err.response?.data?.error || 'Failed to apply changes. Please try again.';
      setError(msg);
      addMessage('assistant', `Error: ${msg}`);
      void speak('I could not apply those changes. Please try again.');
    } finally {
      setIsApplyingChanges(false);
    }
  };

  const handleChangeClick = () => {
    if (!changeInput.trim()) return;
    setShowChangeConfirm(true);
  };

  const toggleChecklistItem = (item: string) => {
    setSelectedChecklistItems((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const handleConfirm = async () => {
    if (!canProceed || isLoading || !sessionId) {
      console.error('[ERNE] Cannot confirm - canProceed:', canProceed, 'isLoading:', isLoading, 'sessionId:', sessionId);
      setError('Cannot create task: missing session or not ready');
      return;
    }
    setIsLoading(true);
    setError(null);

    try {
      // If user didn't manually select items, fallback to all generated suggestions
      const effectiveChecklistTitles = selectedChecklistItems.length > 0
        ? selectedChecklistItems
        : checklistSuggestions
            .map((s) => s.title)
            .filter((title) => Boolean(title && title.trim()));

      const checklistItems = effectiveChecklistTitles.map((title) => ({
        title,
        assigneeId: undefined,
      }));
      const response = await api.erne.confirmConversational(sessionId, checklistItems);
      onTaskCreated(response.data.id);
      handleClose();
    } catch (err: any) {
      console.error('[ERNE] Task creation error:', err);
      console.error('[ERNE] Error response:', err.response?.data);
      const errorMessage = err.response?.data?.error || err.response?.data?.message || err.message || 'Failed to create task. Please try again.';
      setError(errorMessage);
      
      // Log additional details in development
      if (import.meta.env.DEV) {
        console.error('[ERNE] Full error details:', {
          status: err.response?.status,
          statusText: err.response?.statusText,
          data: err.response?.data,
          message: err.message,
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const slotValue = (key: string) => {
    const raw = slots?.[key];
    if (raw && typeof raw === 'object' && 'value' in raw) {
      return raw.value;
    }
    return null;
  };

  const proposalTitle = slotValue('title') as string | null;
  const proposalDescription = slotValue('description') as string | null;
  const proposalAssignee = (slotValue('assigneeName') || slotValue('assigneeId')) as string | null;
  const proposalProject = (slotValue('projectName') || slotValue('projectId')) as string | null;
  const proposalDepartment = (slotValue('departmentName') || slotValue('departmentId')) as string | null;
  const proposalPriority = slotValue('priority') as string | null;
  const proposalDueDateRaw = slotValue('dueDate') as string | Date | null;

  const proposalDueDate =
    proposalDueDateRaw
      ? (() => {
          try {
            const parsed = new Date(proposalDueDateRaw);
            if (Number.isNaN(parsed.getTime())) return String(proposalDueDateRaw);
            return formatDate(parsed, 'MMM dd, yyyy');
          } catch {
            return String(proposalDueDateRaw);
          }
        })()
      : null;

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-3xl rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-6 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500/20 to-indigo-500/20">
              <svg className="h-6 w-6 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
                />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-100">ERNE Task Creator</h2>
              <p className="mt-0.5 text-sm text-slate-400">Your executive assistant for task creation</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleVoice}
              className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                isVoiceEnabled
                  ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-300'
              }`}
              title={isVoiceEnabled ? 'Disable ERNE voice response' : 'Enable ERNE voice response'}
            >
              <span className="inline-flex items-center gap-1.5">
                {isVoiceEnabled ? (
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5L6 9H3v6h3l5 4V5zM19 9a4 4 0 010 6M16.5 7a7 7 0 010 10" />
                  </svg>
                ) : (
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 9v6h4l5 4V5l-5 4H9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3l18 18" />
                  </svg>
                )}
                Voice {isVoiceEnabled ? 'On' : 'Off'}
                {isSpeaking && isVoiceEnabled && (
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                )}
              </span>
            </button>

            <button
              onClick={handleClose}
              className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-y-auto pr-2 -mr-2">
          {/* Structured Errors */}
          {errors.length > 0 && (
            <div className="mb-4 space-y-2">
              {errors.map((err, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg border p-3 text-sm ${
                    err.recoverable
                      ? 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-400'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <svg className="h-5 w-5 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      {err.recoverable ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      )}
                    </svg>
                    <div className="flex-1">
                      <p className="font-medium">{err.message}</p>
                      {err.field && (
                        <p className="mt-1 text-xs opacity-75">Field: {err.field}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Warnings */}
          {warnings.length > 0 && (
            <div className="mb-4 space-y-2">
              {warnings.map((warning, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-blue-500/30 bg-blue-500/10 p-3 text-sm text-blue-400"
                >
                  <div className="flex items-start gap-2">
                    <svg className="h-5 w-5 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <div className="flex-1">
                      <p>{warning.message}</p>
                      {warning.field && (
                        <p className="mt-1 text-xs opacity-75">Field: {warning.field}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* General Error (fallback) */}
          {error && errors.length === 0 && (
            <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-400">
              {error}
            </div>
          )}

          <div className="space-y-4">
            {/* Empty state */}
            {messages.length === 0 && !summary && !question && (
              <div className="rounded-lg border border-slate-700 bg-slate-800/40 p-4 text-center text-slate-300">
                <p className="text-lg font-medium mb-2">How can I assist you today?</p>
                <p className="text-sm text-slate-400">Describe your task, and I'll handle the details.</p>
                <p className="text-xs mt-2 text-slate-500">
                  Example: &quot;Ask Pratibha to prepare Nagrik Store cash counter SOP by tomorrow&quot;
                </p>
              </div>
            )}

            {/* Conversation Thread */}
            {messages.length > 0 && (
              <div className="space-y-3">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2 duration-200`}
                  >
                    <div
                      className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm ${
                        msg.role === 'user'
                          ? 'bg-indigo-600/80 text-indigo-50 rounded-br-sm'
                          : 'border border-slate-700 bg-slate-800/60 text-slate-200 rounded-bl-sm'
                      }`}
                    >
                      {msg.role === 'assistant' && (
                        <div className="mb-1 flex items-center gap-1.5">
                          <div className="h-4 w-4 rounded-md bg-purple-500/30 flex items-center justify-center">
                            <svg className="h-2.5 w-2.5 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                            </svg>
                          </div>
                          <span className="text-[11px] font-medium text-purple-400">ERNE</span>
                        </div>
                      )}
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>
                  </div>
                ))}

                {/* Thinking indicator */}
                {(isLoading || isApplyingChanges) && (
                  <div className="flex justify-start animate-in fade-in duration-200">
                    <div className="max-w-[85%] rounded-xl rounded-bl-sm border border-slate-700 bg-slate-800/60 px-4 py-3">
                      <div className="flex items-center gap-1.5 mb-1">
                        <div className="h-4 w-4 rounded-md bg-purple-500/30 flex items-center justify-center">
                          <svg className="h-2.5 w-2.5 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                          </svg>
                        </div>
                        <span className="text-[11px] font-medium text-purple-400">ERNE</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="h-2 w-2 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="h-2 w-2 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                        <span className="ml-2 text-xs text-slate-500">{isApplyingChanges ? 'Updating proposal...' : 'Thinking...'}</span>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}

            {/* Current proposal details */}
            {(summary || proposalTitle || proposalDescription || proposalAssignee || proposalProject || proposalDepartment || proposalDueDate || proposalPriority) && (
              <div className="rounded-lg border border-slate-700 bg-slate-800/40 p-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                <h3 className="font-semibold text-slate-100 mb-2">Current Proposal:</h3>
                <div className="space-y-2 text-sm text-slate-200">
                  {proposalTitle && (
                    <div>
                      <span className="text-slate-400">Title:</span>{' '}
                      <span className="text-slate-100 font-medium">{proposalTitle}</span>
                    </div>
                  )}
                  {proposalDescription && (
                    <div>
                      <span className="text-slate-400">Description:</span>{' '}
                      <span className="text-slate-200 whitespace-pre-wrap">{proposalDescription}</span>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <span className="text-slate-400">Assignee:</span>{' '}
                      <span className="text-slate-100">{proposalAssignee || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Project:</span>{' '}
                      <span className="text-slate-100">{proposalProject || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Department:</span>{' '}
                      <span className="text-slate-100">{proposalDepartment || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Due Date:</span>{' '}
                      <span className="text-slate-100">{proposalDueDate || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Priority:</span>{' '}
                      <span className="text-slate-100">{proposalPriority || '-'}</span>
                    </div>
                  </div>
                  {!proposalTitle && !proposalDescription && summary && (
                    <div
                      className="text-sm text-slate-300 whitespace-pre-wrap"
                      dangerouslySetInnerHTML={{ __html: summary.replace(/\n/g, '<br />') }}
                    />
                  )}
                </div>
              </div>
            )}

            {question && (
              <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                <h3 className="font-semibold text-indigo-300 mb-2">Clarification Needed:</h3>
                <p className="text-sm text-indigo-200">{question}</p>
              </div>
            )}

            {canProceed && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                <h3 className="font-semibold text-amber-300 mb-2 text-sm">Want to change something?</h3>
                <p className="text-xs text-amber-200/70 mb-3">
                  Describe what you'd like to adjust, and I'll update the proposal.
                </p>
                <div className="space-y-2">
                  <textarea
                    value={changeInput}
                    onChange={(e) => setChangeInput(e.target.value)}
                    placeholder="E.g., Make the SOP more detailed and add a review step"
                    rows={2}
                    className="w-full rounded-lg border border-amber-700/50 bg-amber-900/20 px-3 py-2 text-sm text-amber-100 placeholder-amber-400/50 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 resize-none"
                    disabled={isApplyingChanges || isLoading}
                  />
                  <button
                    onClick={handleChangeClick}
                    disabled={isApplyingChanges || isLoading || !changeInput.trim()}
                    className="w-full rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                  >
                    {isApplyingChanges ? (
                      <>
                        <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          />
                        </svg>
                        Applying Changes...
                      </>
                    ) : (
                      <>
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        Apply Changes
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {checklistSuggestions.length > 0 && canProceed && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                <h3 className="font-semibold text-emerald-300 mb-3">Checklist Suggestions (Optional):</h3>
                <div className="space-y-2">
                  {checklistSuggestions.map((item, index) => (
                    <label
                      key={index}
                      className="flex items-center gap-2 cursor-pointer hover:bg-emerald-500/10 p-2 rounded"
                    >
                      <input
                        type="checkbox"
                        checked={selectedChecklistItems.includes(item.title)}
                        onChange={() => toggleChecklistItem(item.title)}
                        className="rounded border-slate-600 bg-slate-700 text-emerald-500 focus:ring-emerald-500"
                      />
                      <span className="text-sm text-emerald-100">{item.title}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Input and action buttons (ALWAYS present) */}
        <div className="mt-6 flex-shrink-0">
          <div className="relative">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={question ? 'Your response...' : 'Describe your task or suggest changes...'}
              className="w-full rounded-lg border border-slate-700 bg-slate-800/40 px-4 py-3 pr-12 text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all min-h-[60px] resize-none"
              disabled={isLoading}
            />
            <button
              type="button"
              onClick={startListening}
              disabled={isLoading}
              className={`absolute right-3 top-3 p-2 rounded-lg transition-all ${
                isListening ? 'bg-rose-500/20 text-rose-400 animate-pulse' : 'bg-purple-500/20 text-purple-400 hover:bg-purple-500/30'
              }`}
              title={isListening ? 'Stop Listening' : 'Start Voice Input'}
            >
              {isListening ? (
                <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 6h12v12H6z" />
                </svg>
              ) : (
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
                  />
                </svg>
              )}
            </button>
          </div>

          <div className="flex justify-end gap-3 mt-4">
            <button
              onClick={handleClose}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800"
              disabled={isLoading}
            >
              Cancel
            </button>

            {canProceed ? (
              <button
                onClick={handleConfirm}
                disabled={isLoading || !sessionId}
                className="rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-emerald-500/25 transition-all hover:shadow-xl hover:shadow-emerald-500/40 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isLoading ? (
                  <>
                    <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    Creating...
                  </>
                ) : (
                  <>
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Confirm & Create
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={handleSend}
                disabled={isLoading || !input.trim()}
                className="rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-purple-500/25 transition-all hover:shadow-xl hover:shadow-purple-500/40 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isLoading ? (
                  <>
                    <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    Processing...
                  </>
                ) : (
                  <>
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    Process Input
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Dialog */}
      {showChangeConfirm && (
        <div 
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 animate-in fade-in duration-200"
          onClick={(e) => {
            // Prevent closing main modal when clicking confirmation dialog backdrop
            e.stopPropagation();
            // Only close confirmation dialog, not the main modal
            if (e.target === e.currentTarget) {
              setShowChangeConfirm(false);
            }
          }}
        >
          <div 
            className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6 shadow-2xl animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-slate-100 mb-2">Apply Changes?</h3>
            <p className="text-sm text-slate-300 mb-4">
              This will update the proposal using AI. The current proposal will be revised based on your request.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowChangeConfirm(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handleApplyChanges}
                disabled={isApplyingChanges}
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isApplyingChanges ? 'Applying...' : 'Confirm & Apply'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};

export default ERNEChatCreator;



