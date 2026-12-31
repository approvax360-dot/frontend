import { useState, useRef, useEffect } from 'react';
import { TaskFlag, TASK_FLAGS } from '../types/task';
import { normalizeTaskFlag, TASK_FLAG_LABELS } from '../utils/taskFlag';

interface PriorityFlagDropdownProps {
  value: TaskFlag;
  onChange: (flag: TaskFlag) => void;
  disabled?: boolean;
  className?: string;
}

const FLAG_LABELS = TASK_FLAG_LABELS;

const FLAG_COLORS: Record<TaskFlag, string> = {
  NONE: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  HIGH: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  LOW: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  BLOCKED: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
  CLIENT_WAIT: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
  INTERNAL_WAIT: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
};

export default function PriorityFlagDropdown({
  value,
  onChange,
  disabled = false,
  className = '',
}: PriorityFlagDropdownProps) {
  const selected = normalizeTaskFlag(value);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      buttonRef.current?.focus();
    }
  };

  const handleSelect = (flag: TaskFlag) => {
    onChange(flag);
    setIsOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <div 
      ref={containerRef} 
      className={`relative ${isOpen ? 'z-[100]' : 'z-50'} ${className}`}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={`w-full flex items-center justify-between rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 ${
          disabled ? 'cursor-not-allowed opacity-50' : 'hover:border-indigo-400 cursor-pointer'
        }`}
      >
        <span className={`inline-flex items-center gap-2 px-2 py-0.5 rounded text-xs font-medium ${FLAG_COLORS[selected]}`}>
          {FLAG_LABELS[selected]}
        </span>
        <svg
          className={`h-4 w-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && !disabled && (
        <div 
          className="absolute z-[10000] mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800"
          onKeyDown={handleKeyDown}
        >
          <ul className="py-1">
            {TASK_FLAGS.map((flag) => (
              <li
                key={flag}
                onClick={() => handleSelect(flag)}
                className={`cursor-pointer px-4 py-2 text-sm transition hover:bg-slate-100 dark:hover:bg-slate-700 ${
                  selected === flag ? 'bg-indigo-50 dark:bg-indigo-900/20' : ''
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${FLAG_COLORS[flag]}`}>
                    {FLAG_LABELS[flag]}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}


