/**
 * Conversational Phase - Multi-turn slot filling
 * 
 * CONTRACT:
 * - AI fires ONLY when user clicks "Process Input" button
 * - Voice input appends text, NEVER auto-submits
 * - Typing does NOT trigger AI
 * - History is append-only, immutable
 */

import { useState, useEffect, useRef } from 'react';
import api from '../../services/api';

interface ConversationalPhaseProps {
  sessionId: string | null;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  selectedProjectId?: string | null;
  selectedFolderId?: string | null;
  onProposalReady: (
    slots: any,
    sessionId: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }>,
    suggestions?: Array<{ title: string; confidence: number }>
  ) => void;
}

export default function ConversationalPhase({
  sessionId,
  history,
  selectedProjectId,
  selectedFolderId,
  onProposalReady,
}: ConversationalPhaseProps) {
  const [input, setInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<string | null>(null);
  const [currentSummary, setCurrentSummary] = useState<string | null>(null);
  
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<any>(null);

  // Voice recognition setup
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      const recognition = new SpeechRecognition();
      
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        // CONTRACT: Voice input APPENDS, never auto-submits
        setInput(prev => prev + (prev ? ' ' : '') + transcript);
        setIsListening(false);
      };

      recognition.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setError('Microphone permission denied. Please enable microphone access.');
        } else if (event.error === 'no-speech') {
          setError('No speech detected. Please try again.');
        } else {
          setError('Speech recognition failed. Please try again.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const startVoiceInput = () => {
    if (!recognitionRef.current) {
      setError('Speech recognition is not supported in your browser. Please use Chrome or Edge.');
      return;
    }
    
    if (isListening) {
      stopVoiceInput();
      return;
    }

    setError(null);
    setIsListening(true);
    
    try {
      recognitionRef.current.start();
    } catch (err) {
      console.error('Failed to start recognition:', err);
      setIsListening(false);
      setError('Failed to start voice input. Please ensure microphone is available.');
    }
  };

  const stopVoiceInput = () => {
    if (recognitionRef.current && isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  };

  // BOUNDARY: AI can ONLY fire here, on explicit button click
  const processInput = async () => {
    if (!input.trim()) {
      setError('Please enter or speak a task description.');
      return;
    }

    setIsProcessing(true);
    setError(null);
    setCurrentQuestion(null);
    setCurrentSummary(null);

    try {
      const response = await api.erne.processConversational(
        input.trim(),
        sessionId,
        selectedProjectId,
        selectedFolderId
      );

      if (response.data.canProceed) {
        // Ready to show proposal
        onProposalReady(
          response.data.slots,
          response.data.sessionId,
          response.data.conversationHistory || [],
          response.data.checklistSuggestions
        );
      } else {
        // Continue conversation
        setCurrentQuestion(response.data.question || null);
        setCurrentSummary(response.data.summary || null);
      }

      setInput(''); // Clear input after processing
    } catch (err: any) {
      console.error('[ERNE] Processing error:', err);
      setError(err.response?.data?.error || 'Failed to process input. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter (without shift) submits
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isProcessing && input.trim()) {
        processInput();
      }
    }
  };

  return (
    <div className="p-8">
      {/* Conversation History */}
      {history.length > 0 && (
        <div className="mb-6 space-y-3">
          {history.map((msg, idx) => (
            <div
              key={idx}
              className={`p-4 rounded-lg border ${
                msg.role === 'user'
                  ? 'bg-indigo-950/30 border-indigo-800/30 ml-12'
                  : 'bg-slate-800/50 border-slate-700 mr-12'
              } animate-in slide-in-from-bottom-2 duration-300`}
            >
              <div className="text-xs font-semibold text-slate-500 uppercase mb-1">
                {msg.role === 'user' ? 'You' : 'ERNE'}
              </div>
              <div className="text-sm text-slate-200 whitespace-pre-wrap">{msg.content}</div>
            </div>
          ))}
        </div>
      )}

      {/* Current Question */}
      {currentQuestion && (
        <div className="mb-6 p-4 rounded-lg border border-amber-800/30 bg-amber-950/30 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <div className="text-sm font-semibold text-amber-200 mb-1">Clarification Needed</div>
              <div className="text-sm text-amber-300">{currentQuestion}</div>
            </div>
          </div>
        </div>
      )}

      {/* Welcome / Instructions */}
      {history.length === 0 && !currentQuestion && (
        <div className="mb-6 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-purple-500/20 to-indigo-500/20 mb-4">
            <svg className="w-8 h-8 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-slate-100 mb-2">
            How can I assist you today?
          </h3>
          <p className="text-sm text-slate-400 mb-3">
            Describe your task in natural language, or use voice input.
          </p>
          <p className="text-xs text-slate-500">
            Example: "Create website redesign task assigned to John due next Friday in Marketing project"
          </p>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="mb-6 px-4 py-3 bg-red-950/50 border border-red-800 rounded-lg flex items-start gap-3">
          <svg className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div className="text-sm text-red-300">{error}</div>
        </div>
      )}

      {/* Input Area */}
      <div className="relative mb-6">
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={currentQuestion ? "Your response..." : "Describe your task..."}
          className="w-full h-32 bg-slate-950/50 border border-slate-700 rounded-lg px-4 py-3 pr-14 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
          disabled={isProcessing}
        />
        
        {/* Voice Input Button */}
        <button
          type="button"
          onClick={startVoiceInput}
          disabled={isProcessing}
          className={`absolute right-3 top-3 p-2 rounded-lg transition-all ${
            isListening
              ? 'bg-rose-500/20 text-rose-400 animate-pulse'
              : 'bg-purple-500/20 text-purple-400 hover:bg-purple-500/30'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
          title={isListening ? "Stop Listening" : "Start Voice Input"}
        >
          {isListening ? (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 6h12v12H6z" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
          )}
        </button>
      </div>

      {/* Action Button */}
      <div className="flex items-center justify-between">
        <div className="text-xs text-slate-500">
          <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded font-mono mr-1">↵</kbd>
          to process
          {recognitionRef.current && (
            <>
              <span className="mx-2">•</span>
              <span className="text-purple-400">Voice input available</span>
            </>
          )}
        </div>
        
        <button
          onClick={processInput}
          disabled={isProcessing || !input.trim()}
          className="px-6 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-sm font-semibold rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg shadow-purple-500/25"
        >
          {isProcessing ? (
            <>
              <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              Process Input
            </>
          )}
        </button>
      </div>

      {/* Hint */}
      <div className="mt-6 px-4 py-3 bg-slate-800/50 border border-slate-700 rounded-lg">
        <div className="flex items-start gap-3">
          <svg className="w-5 h-5 text-indigo-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div className="text-sm text-slate-300">
            <div className="font-semibold mb-1">How ERNE works:</div>
            <ul className="text-slate-400 space-y-1">
              <li>• I'll ask questions to fill in any missing details</li>
              <li>• Once I have what I need, I'll show you a complete proposal</li>
              <li>• You can review, edit, and confirm before creating the task</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}


