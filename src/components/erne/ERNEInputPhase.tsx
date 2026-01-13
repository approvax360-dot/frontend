/**
 * ERNE Input Phase
 * Phase 1: User describes task in natural language
 * 
 * NO live parsing. NO automatic analysis.
 * Generation triggered ONLY by explicit button click.
 */

interface ERNEInputPhaseProps {
  input: string;
  onInputChange: (value: string) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  error: string | null;
}

export default function ERNEInputPhase({
  input,
  onInputChange,
  onGenerate,
  isGenerating,
  error,
}: ERNEInputPhaseProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Cmd/Ctrl+Enter to generate
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      onGenerate();
    }
  };

  return (
    <div className="p-8">
      {/* Instructions */}
      <div className="mb-6">
        <h3 className="text-xl font-semibold text-slate-100 mb-2">
          Describe the task you want to create
        </h3>
        <p className="text-sm text-slate-400">
          Use natural language. Include who should do it, when it's due, and what needs to be done.
        </p>
      </div>

      {/* Input Area */}
      <div className="mb-6">
        <textarea
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Example: Review the Q4 budget proposal by Friday. Assign to Sarah. Need to check revenue projections and expense allocations."
          className="w-full h-48 bg-slate-950/50 border border-slate-700 rounded-lg px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
          autoFocus
        />
      </div>

      {/* Error Display */}
      {error && (
        <div className="mb-6 px-4 py-3 bg-red-950/50 border border-red-800 rounded-lg flex items-start gap-3">
          <svg className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div className="text-sm text-red-300">{error}</div>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between">
        <div className="text-xs text-slate-500">
          <kbd className="px-2 py-1 bg-slate-800 border border-slate-700 rounded font-mono mr-1">⌘↵</kbd>
          or click Generate to analyze
        </div>
        
        <button
          onClick={onGenerate}
          disabled={isGenerating || !input.trim()}
          className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg"
        >
          {isGenerating ? (
            <>
              <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              Generate Task
            </>
          )}
        </button>
      </div>

      {/* Hint */}
      <div className="mt-8 px-4 py-3 bg-slate-800/50 border border-slate-700 rounded-lg">
        <div className="flex items-start gap-3">
          <svg className="w-5 h-5 text-indigo-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div className="text-sm text-slate-300">
            <div className="font-semibold mb-1">How ERNE works:</div>
            <ul className="text-slate-400 space-y-1">
              <li>• Click "Generate Task" to analyze your input once</li>
              <li>• Review and edit the proposal as needed</li>
              <li>• Create the task when ready</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}


