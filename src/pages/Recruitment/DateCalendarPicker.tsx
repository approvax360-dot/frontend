import { useEffect, useRef, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import { format } from 'date-fns';
import { detailPage } from '../../components/detail/styles';
import 'react-day-picker/style.css';

type Props = {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
};

function parseDate(value: string) {
  if (!value) return undefined;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function toDateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function DateCalendarPicker({ value, onChange, required }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const selected = parseDate(value);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  return (
    <div ref={rootRef} className="relative mt-1">
      <input type="hidden" value={value} required={required} readOnly />
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`${detailPage.fieldInput} flex items-center justify-between text-left`}
      >
        <span className={value ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400'}>
          {selected ? format(selected, 'dd MMM yyyy') : 'Select date'}
        </span>
        <svg className="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      </button>
      {open && (
        <div className="absolute z-30 mt-2 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <DayPicker
            mode="single"
            selected={selected}
            onSelect={(next) => {
              if (!next) return;
              onChange(toDateValue(next));
              setOpen(false);
            }}
            disabled={{ before: new Date(new Date().setHours(0, 0, 0, 0)) }}
            className="mx-auto"
          />
        </div>
      )}
    </div>
  );
}
