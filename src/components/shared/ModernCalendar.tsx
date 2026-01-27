import { useState, useEffect, useRef, useId } from 'react';
import { format, getDay, getDate, startOfMonth } from 'date-fns';
import api from '../../services/api';

interface ModernCalendarProps {
  value: Date | null;
  onChange: (date: Date | null) => void;
  placeholder?: string;
  minDate?: Date;
  maxDate?: Date;
  required?: boolean;
  excludeWeekends?: boolean; // If true, disable weekends and holidays
  excludeHolidays?: boolean; // If true, disable bank holidays
  id?: string; // Form field id for accessibility
  name?: string; // Form field name for form submission
}

const ModernCalendar = ({ 
  value, 
  onChange, 
  placeholder, 
  minDate, 
  maxDate, 
  required,
  excludeWeekends = false,
  excludeHolidays = false,
  id,
  name,
}: ModernCalendarProps) => {
  // Auto-generate id and name if not provided
  const autoId = useId();
  const finalId = id || `calendar-${autoId}`;
  const finalName = name || `calendar-${autoId}`;
  const [holidayDates, setHolidayDates] = useState<string[]>([]);
  const [saturdayConfig, setSaturdayConfig] = useState<'none' | 'all' | 'alternate' | '2nd_4th'>('none');
  const [isFetched, setIsFetched] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const fetchPromiseRef = useRef<Promise<void> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Lazy fetch: only fetch when user interacts with the input (onFocus)
  const fetchWorkingDaysConfig = async () => {
    // If already fetched or currently fetching, skip
    if (isFetched || isFetching) {
      if (fetchPromiseRef.current) {
        await fetchPromiseRef.current;
      }
      return;
    }

    if (!excludeWeekends && !excludeHolidays) {
      return;
    }

    setIsFetching(true);
    
    // Create a shared promise to prevent duplicate requests
    fetchPromiseRef.current = Promise.all([
      api.get('/bank-holidays').then(res => {
        return res.data.map((h: any) => h.date);
      }).catch(() => []),
      api.get('/bank-holidays/saturday-config').then(res => {
        return res.data.saturdayWorking || 'none';
      }).catch(() => 'none'),
    ]).then(([holidays, saturday]) => {
      setHolidayDates(holidays);
      setSaturdayConfig(saturday);
      setIsFetched(true);
      setIsFetching(false);
      fetchPromiseRef.current = null;
    }).catch(() => {
      setIsFetching(false);
      fetchPromiseRef.current = null;
    });

    await fetchPromiseRef.current;
  };

  // Fetch on focus (when user clicks/interacts with the input)
  const handleFocus = () => {
    if ((excludeWeekends || excludeHolidays) && !isFetched && !isFetching) {
      fetchWorkingDaysConfig();
    }
  };

  // Check if a date is a valid working day
  const isValidWorkingDay = (date: Date): boolean => {
    if (!excludeWeekends && !excludeHolidays) return true;
    
    // If not fetched yet, allow the date (validation will happen after fetch completes)
    // This prevents blocking user input while data is loading
    if (!isFetched) return true;
    
    const dateStr = format(date, 'yyyy-MM-dd');
    
    // Check if it's a holiday - normalize both dates for comparison
    if (excludeHolidays) {
      const normalizedHolidays = holidayDates.map(h => {
        // Handle different possible formats
        if (typeof h === 'string') {
          // If it's already YYYY-MM-DD, use it as is
          if (/^\d{4}-\d{2}-\d{2}$/.test(h)) return h;
          // If it's a date string, parse and format it
          try {
            const d = new Date(h);
            return format(d, 'yyyy-MM-dd');
          } catch {
            return h;
          }
        }
        return h;
      });
      if (normalizedHolidays.includes(dateStr)) {
        return false;
      }
    }
    
    const dayOfWeek = getDay(date); // 0 = Sunday, 6 = Saturday
    
    // Sunday is always a holiday
    if (excludeWeekends && dayOfWeek === 0) return false;
    
    // Check Saturday configuration (reversed logic: config specifies NON-WORKING Saturdays)
    if (excludeWeekends && dayOfWeek === 6) { // Saturday
      if (saturdayConfig === 'none') return true; // All Saturdays are working days
      if (saturdayConfig === 'all') return false; // All Saturdays are non-working days
      
      if (saturdayConfig === 'alternate') {
        // Alternate Saturdays are non-working
        const monthStart = startOfMonth(date);
        const daysFromStart = Math.floor((date.getTime() - monthStart.getTime()) / (1000 * 60 * 60 * 24));
        const weekNumber = Math.floor(daysFromStart / 7);
        return weekNumber % 2 !== 0; // Odd weeks = working, even weeks = non-working
      }
      
      if (saturdayConfig === '2nd_4th') {
        // 2nd and 4th Saturdays are non-working
        const dayOfMonth = getDate(date);
        const monthStart = startOfMonth(date);
        const firstSaturday = 7 - getDay(monthStart); // Days until first Saturday
        const saturdayNumber = Math.floor((dayOfMonth - firstSaturday) / 7) + 1;
        // If it's 2nd or 4th Saturday, it's non-working (return false)
        return !(saturdayNumber === 2 || saturdayNumber === 4);
      }
    }
    
    // Monday to Friday are always working days
    return true;
  };

  // Convert Date to YYYY-MM-DD format for native input (using local timezone, not UTC)
  const dateValue = value ? (() => {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  })() : '';
  
  // Convert YYYY-MM-DD string to Date object
  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const dateString = e.target.value;
    if (dateString) {
      // Create date at local midnight to avoid timezone issues
      const date = new Date(dateString + 'T00:00:00');
      
      // If data is still loading, wait for it to complete before validating
      if ((excludeWeekends || excludeHolidays) && !isFetched && isFetching) {
        await fetchPromiseRef.current;
      }
      
      // Validate the selected date if weekend/holiday exclusion is enabled
      if ((excludeWeekends || excludeHolidays) && isFetched && !isValidWorkingDay(date)) {
        alert('Selected date falls on a holiday or non-working day. Please select a working day.');
        // Reset the input value immediately
        e.target.value = value ? (() => {
          const year = value.getFullYear();
          const month = String(value.getMonth() + 1).padStart(2, '0');
          const day = String(value.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        })() : '';
        // Prevent the onChange callback
        return;
      }
      
      onChange(date);
    } else {
      onChange(null);
    }
  };

  // Also validate on blur to catch any edge cases
  const handleBlur = async (e: React.FocusEvent<HTMLInputElement>) => {
    const dateString = e.target.value;
    if (dateString && (excludeWeekends || excludeHolidays)) {
      // If data is still loading, wait for it to complete before validating
      if (!isFetched && isFetching) {
        await fetchPromiseRef.current;
      }
      
      if (isFetched) {
        const date = new Date(dateString + 'T00:00:00');
        if (!isValidWorkingDay(date)) {
          alert('Selected date falls on a holiday or non-working day. Please select a working day.');
          e.target.value = value ? (() => {
            const year = value.getFullYear();
            const month = String(value.getMonth() + 1).padStart(2, '0');
            const day = String(value.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
          })() : '';
          // Reset the onChange value too
          onChange(value);
        }
      }
    }
  };

  // Format min/max dates for native input (using local timezone, not UTC)
  const minDateString = minDate ? (() => {
    const year = minDate.getFullYear();
    const month = String(minDate.getMonth() + 1).padStart(2, '0');
    const day = String(minDate.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  })() : undefined;
  const maxDateString = maxDate ? (() => {
    const year = maxDate.getFullYear();
    const month = String(maxDate.getMonth() + 1).padStart(2, '0');
    const day = String(maxDate.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  })() : undefined;

  const handleIconClick = () => {
    inputRef.current?.showPicker?.();
    inputRef.current?.focus();
  };

  return (
    <div className="relative">
      <div className="flex items-center">
        <button
          type="button"
          onClick={handleIconClick}
          className="absolute left-2 z-10 p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          aria-label="Open date picker"
        >
          <svg 
            className="h-4 w-4 text-slate-500 dark:text-slate-300" 
            fill="none" 
            viewBox="0 0 24 24" 
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </button>
        <input
          ref={inputRef}
          type="date"
          id={finalId}
          name={finalName}
          value={dateValue}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          min={minDateString}
          max={maxDateString}
          placeholder={placeholder}
          required={required}
          className="w-auto min-w-[140px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 pl-8 pr-2.5 text-sm text-slate-900 shadow-sm transition-all duration-150 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-400 [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer"
        />
      </div>
    </div>
  );
};

export default ModernCalendar;
