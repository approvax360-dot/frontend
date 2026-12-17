import { useEffect, useMemo, useRef, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import { format } from 'date-fns';
import { detailPage } from '../../components/detail/styles';
import 'react-day-picker/style.css';

type Props = {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
};

function parseValue(value: string) {
  if (!value) return { date: undefined as Date | undefined, hour12: 10, minute: 0, ampm: 'AM' as 'AM' | 'PM' };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { date: undefined, hour12: 10, minute: 0, ampm: 'AM' as 'AM' | 'PM' };
  }
  const hours = date.getHours();
  return {
    date,
    hour12: hours % 12 || 12,
    minute: date.getMinutes(),
    ampm: (hours >= 12 ? 'PM' : 'AM') as 'AM' | 'PM',
  };
}

function toLocalValue(date: Date, hour12: number, minute: number, ampm: 'AM' | 'PM') {
  const hour24 = ampm === 'PM' ? (hour12 % 12) + 12 : hour12 % 12;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}T${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function clockPoint(index: number, total: number, radius: number) {
  const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
  return { x: 96 + radius * Math.cos(angle), y: 96 + radius * Math.sin(angle) };
}

export default function InterviewDateTimePicker({ value, onChange, required }: Props) {
  const parsed = parseValue(value);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState<Date | undefined>(parsed.date);
  const [hour12, setHour12] = useState(parsed.hour12);
  const [minute, setMinute] = useState(parsed.minute);
  const [ampm, setAmpm] = useState<'AM' | 'PM'>(parsed.ampm);
  const [clockMode, setClockMode] = useState<'hour' | 'minute'>('hour');
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const next = parseValue(value);
    setDate(next.date || new Date());
    setHour12(next.hour12);
    setMinute(next.minute);
    setAmpm(next.ampm);
    setClockMode('hour');
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const label = useMemo(() => {
    if (!value) return 'Select date and time';
    const dateValue = new Date(value);
    if (Number.isNaN(dateValue.getTime())) return 'Select date and time';
    return format(dateValue, 'EEE, dd MMM yyyy · hh:mm a');
  }, [value]);

  const apply = () => {
    if (!date) return;
    onChange(toLocalValue(date, hour12, minute, ampm));
    setOpen(false);
  };

  const hourMarks = Array.from({ length: 12 }, (_, i) => i + 1);
  const minuteMarks = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
  const handAngle = clockMode === 'hour'
    ? ((hour12 % 12) / 12) * 360
    : (minute / 60) * 360;

  return (
    <div ref={rootRef} className="relative mt-1">
      <input type="hidden" value={value} required={required} readOnly />
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`${detailPage.fieldInput} flex items-center justify-between text-left`}
      >
        <span className={value ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400'}>{label}</span>
        <span className="ml-3 flex items-center gap-1 text-slate-500">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </span>
      </button>

      {open && (
        <div className="absolute z-30 mt-2 w-[min(100%,28rem)] rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
            <DayPicker
              mode="single"
              selected={date}
              onSelect={(next) => next && setDate(next)}
              disabled={{ before: new Date(new Date().setHours(0, 0, 0, 0)) }}
              className="mx-auto"
            />
            <div className="flex flex-col items-center">
              <p className={detailPage.fieldLabel}>{clockMode === 'hour' ? 'Select hour' : 'Select minutes'}</p>
              <div className="mt-2 flex gap-1 rounded-lg bg-slate-100 p-1 text-sm dark:bg-slate-800">
                <button type="button" className={`rounded-md px-2 py-1 ${clockMode === 'hour' ? 'bg-white font-semibold dark:bg-slate-700' : ''}`} onClick={() => setClockMode('hour')}>
                  {String(hour12).padStart(2, '0')}
                </button>
                <span className="px-1 py-1">:</span>
                <button type="button" className={`rounded-md px-2 py-1 ${clockMode === 'minute' ? 'bg-white font-semibold dark:bg-slate-700' : ''}`} onClick={() => setClockMode('minute')}>
                  {String(minute).padStart(2, '0')}
                </button>
                <button type="button" className={`ml-1 rounded-md px-2 py-1 ${ampm === 'AM' ? 'bg-indigo-600 text-white' : ''}`} onClick={() => setAmpm('AM')}>AM</button>
                <button type="button" className={`rounded-md px-2 py-1 ${ampm === 'PM' ? 'bg-indigo-600 text-white' : ''}`} onClick={() => setAmpm('PM')}>PM</button>
              </div>
              <svg viewBox="0 0 192 192" className="mt-3 h-44 w-44">
                <circle cx="96" cy="96" r="88" className="fill-slate-50 stroke-slate-200 dark:fill-slate-800 dark:stroke-slate-700" />
                <line
                  x1="96"
                  y1="96"
                  x2={96 + 58 * Math.cos((handAngle - 90) * Math.PI / 180)}
                  y2={96 + 58 * Math.sin((handAngle - 90) * Math.PI / 180)}
                  className="stroke-indigo-600"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle cx="96" cy="96" r="4" className="fill-indigo-600" />
                {(clockMode === 'hour' ? hourMarks : minuteMarks).map((mark, index) => {
                  const point = clockPoint(clockMode === 'hour' ? mark : index, 12, 68);
                  const active = clockMode === 'hour' ? mark === hour12 : mark === minute;
                  return (
                    <g key={mark} className="cursor-pointer" onClick={() => {
                      if (clockMode === 'hour') {
                        setHour12(mark);
                        setClockMode('minute');
                      } else {
                        setMinute(mark);
                      }
                    }}>
                      <circle cx={point.x} cy={point.y} r="14" className={active ? 'fill-indigo-600' : 'fill-transparent'} />
                      <text
                        x={point.x}
                        y={point.y + 4}
                        textAnchor="middle"
                        className={`text-[11px] ${active ? 'fill-white' : 'fill-slate-700 dark:fill-slate-200'}`}
                      >
                        {clockMode === 'hour' ? mark : String(mark).padStart(2, '0')}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" className={detailPage.btnSecondary} onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className={detailPage.btnPrimary} onClick={apply} disabled={!date}>Set date and time</button>
          </div>
        </div>
      )}
    </div>
  );
}
