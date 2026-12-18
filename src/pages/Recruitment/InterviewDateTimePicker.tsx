import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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

function clockPercent(index: number, total: number, radiusPct: number) {
  const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
  return { left: 50 + radiusPct * Math.cos(angle), top: 50 + radiusPct * Math.sin(angle) };
}

export default function InterviewDateTimePicker({ value, onChange, required }: Props) {
  const parsed = parseValue(value);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState<Date | undefined>(parsed.date);
  const [hour12, setHour12] = useState(parsed.hour12);
  const [minute, setMinute] = useState(parsed.minute);
  const [ampm, setAmpm] = useState<'AM' | 'PM'>(parsed.ampm);
  const [clockMode, setClockMode] = useState<'hour' | 'minute'>('hour');
  const [coords, setCoords] = useState({ top: 8, left: 8, width: 360 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const placePopover = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(window.innerWidth - 16, 360);
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
    const estimatedHeight = Math.min(window.innerHeight - 16, 560);
    const below = rect.bottom + 8;
    const top = below + 280 > window.innerHeight - 8
      ? Math.max(8, window.innerHeight - estimatedHeight - 8)
      : below;
    setCoords({ top, left, width });
  };

  useEffect(() => {
    if (!open) return;
    const next = parseValue(value);
    setDate(next.date || new Date());
    setHour12(next.hour12);
    setMinute(next.minute);
    setAmpm(next.ampm);
    setClockMode('hour');
    placePopover();
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onReposition = () => placePopover();
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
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
  const minuteOptions = minuteMarks.includes(minute) ? minuteMarks : [...minuteMarks, minute].sort((a, b) => a - b);
  const handAngle = clockMode === 'hour'
    ? ((hour12 % 12) / 12) * 360
    : (minute / 60) * 360;
  const marks = clockMode === 'hour' ? hourMarks : minuteMarks;

  return (
    <div className="relative mt-1">
      <input type="hidden" value={value} required={required} readOnly />
      <button
        ref={triggerRef}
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

      {open && createPortal(
        <div
          ref={popoverRef}
          className="fixed z-[80] max-h-[min(36rem,calc(100vh-1rem))] overflow-auto rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          style={{ top: coords.top, left: coords.left, width: coords.width }}
        >
          <DayPicker
            mode="single"
            selected={date}
            onSelect={(next) => next && setDate(next)}
            disabled={{ before: new Date(new Date().setHours(0, 0, 0, 0)) }}
            className="mx-auto"
          />
          <div className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-700">
            <p className={detailPage.fieldLabel}>{clockMode === 'hour' ? 'Select hour' : 'Select minutes'}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label className="text-xs text-slate-500">
                Hour
                <select
                  className={`${detailPage.fieldSelect} mt-1 min-w-[4.5rem]`}
                  value={hour12}
                  onChange={(e) => {
                    setHour12(Number(e.target.value));
                    setClockMode('minute');
                  }}
                >
                  {hourMarks.map((hour) => <option key={hour} value={hour}>{String(hour).padStart(2, '0')}</option>)}
                </select>
              </label>
              <label className="text-xs text-slate-500">
                Minute
                <select
                  className={`${detailPage.fieldSelect} mt-1 min-w-[4.5rem]`}
                  value={minute}
                  onChange={(e) => setMinute(Number(e.target.value))}
                >
                  {minuteOptions.map((mark) => <option key={mark} value={mark}>{String(mark).padStart(2, '0')}</option>)}
                </select>
              </label>
              <div className="mt-4 flex gap-1">
                <button type="button" className={`rounded-md px-2 py-1 text-sm ${ampm === 'AM' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`} onClick={() => setAmpm('AM')}>AM</button>
                <button type="button" className={`rounded-md px-2 py-1 text-sm ${ampm === 'PM' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`} onClick={() => setAmpm('PM')}>PM</button>
              </div>
            </div>
            <div className="mt-2 flex gap-1 rounded-lg bg-slate-100 p-1 text-sm dark:bg-slate-800">
              <button type="button" className={`rounded-md px-2 py-1 ${clockMode === 'hour' ? 'bg-white font-semibold dark:bg-slate-700' : ''}`} onClick={() => setClockMode('hour')}>
                Hour {String(hour12).padStart(2, '0')}
              </button>
              <button type="button" className={`rounded-md px-2 py-1 ${clockMode === 'minute' ? 'bg-white font-semibold dark:bg-slate-700' : ''}`} onClick={() => setClockMode('minute')}>
                Min {String(minute).padStart(2, '0')}
              </button>
            </div>
            <div className="relative mx-auto mt-3 h-44 w-44 rounded-full bg-slate-50 dark:bg-slate-800">
              <span
                className="absolute left-1/2 top-1/2 h-[3.6rem] w-[3px] origin-bottom rounded-full bg-indigo-600"
                style={{ transform: `translate(-50%, -100%) rotate(${handAngle}deg)` }}
              />
              <span className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-600" />
              {marks.map((mark, index) => {
                const point = clockPercent(clockMode === 'hour' ? mark : index, 12, 36);
                const active = clockMode === 'hour' ? mark === hour12 : mark === minute;
                return (
                  <button
                    key={`${clockMode}-${mark}`}
                    type="button"
                    className={`absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs ${
                      active ? 'bg-indigo-600 text-white' : 'text-slate-700 hover:bg-indigo-50 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                    style={{ left: `${point.left}%`, top: `${point.top}%` }}
                    onClick={() => {
                      if (clockMode === 'hour') {
                        setHour12(mark);
                        setClockMode('minute');
                      } else {
                        setMinute(mark);
                      }
                    }}
                  >
                    {clockMode === 'hour' ? mark : String(mark).padStart(2, '0')}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" className={detailPage.btnSecondary} onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className={detailPage.btnPrimary} onClick={apply} disabled={!date}>Set date and time</button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
