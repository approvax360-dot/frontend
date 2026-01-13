/**
 * ERNE Input Component
 * Natural language input with parsing indicator
 */

interface ERNEInputProps {
  value: string;
  onChange: (value: string) => void;
  isLoading: boolean;
  error: string | null;
}

export default function ERNEInput({ value, onChange, isLoading, error }: ERNEInputProps) {
  return (
    <div className="space-y-2">
      <label htmlFor="erne-input" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
        Describe the task
      </label>
      <div className="relative">
        <textarea
          id="erne-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="e.g., Review Q4 proposal by Friday, assign to Sarah"
          rows={3}
          className="w-full px-4 py-3 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
        />
        {isLoading && (
          <div className="absolute right-3 top-3">
            <div className="h-4 w-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>
      {error && (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}


