import { useState, useRef, useEffect } from 'react';
import { DayPicker, type Matcher } from 'react-day-picker';
import 'react-day-picker/dist/style.css';
import { format } from 'date-fns';

interface ModernCalendarProps {
  value: Date | null;
  onChange: (date: Date | null) => void;
  placeholder?: string;
  minDate?: Date;
  maxDate?: Date;
}

const ModernCalendar = ({ value, onChange, placeholder, minDate, maxDate }: ModernCalendarProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleDayClick = (day: Date | undefined) => {
    onChange(day ?? null);
    setIsOpen(false);
  };
  
  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(null);
  };

  const formattedDate = value ? format(value, 'MMM d, yyyy') : '';

  return (
    <div ref={containerRef} className="relative w-full">
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center cursor-pointer w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-all duration-150 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-400"
      >
        <svg className="h-4 w-4 mr-2 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <span className={`flex-1 ${value ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400'}`}>
          {value ? formattedDate : placeholder || 'Select date'}
        </span>
        {value && (
          <button
            onClick={handleClear}
            className="ml-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {isOpen && (
        <div className="absolute left-0 top-full z-20 mt-2 min-w-[280px] rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-800">
          <DayPicker
            mode="single"
            selected={value || undefined}
            onSelect={handleDayClick}
            initialFocus
            disabled={(() => {
              const matchers: Matcher[] = [];
              if (minDate) matchers.push({ before: minDate });
              if (maxDate) matchers.push({ after: maxDate });
              return matchers.length > 0 ? matchers : undefined;
            })()}
            classNames={{
              root: 'p-2',
              caption: 'flex justify-between items-center mb-2 px-2',
              caption_label: 'text-sm font-semibold text-slate-900 dark:text-slate-100',
              nav: 'flex items-center gap-1',
              nav_button: 'h-8 w-8 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700',
              table: 'w-full border-collapse',
              head_row: 'flex mb-2',
              head_cell: 'w-9 text-xs font-medium text-slate-500 dark:text-slate-400',
              row: 'flex w-full mt-1.5',
              cell: 'flex-1',
              day: 'h-9 w-9 flex items-center justify-center rounded-lg text-sm font-medium transition-all duration-150 hover:bg-indigo-50 dark:hover:bg-indigo-900/20',
              day_today: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-400 dark:ring-indigo-800',
              day_selected: 'bg-indigo-600 text-white shadow-md scale-105 hover:bg-indigo-600 dark:hover:bg-indigo-600',
              day_outside: 'text-slate-400 opacity-50',
              day_disabled: 'text-slate-400 opacity-50 cursor-not-allowed',
            }}
          />
        </div>
      )}
    </div>
  );
};

export default ModernCalendar;
