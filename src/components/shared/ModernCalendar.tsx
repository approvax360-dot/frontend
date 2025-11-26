interface ModernCalendarProps {
  value: Date | null;
  onChange: (date: Date | null) => void;
  placeholder?: string;
  minDate?: Date;
  maxDate?: Date;
  required?: boolean;
}

const ModernCalendar = ({ value, onChange, placeholder, minDate, maxDate, required }: ModernCalendarProps) => {
  // Convert Date to YYYY-MM-DD format for native input (using local timezone, not UTC)
  const dateValue = value ? (() => {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  })() : '';
  
  // Convert YYYY-MM-DD string to Date object
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const dateString = e.target.value;
    if (dateString) {
      // Create date at local midnight to avoid timezone issues
      const date = new Date(dateString + 'T00:00:00');
      onChange(date);
    } else {
      onChange(null);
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

  return (
    <div className="relative">
      <div className="flex items-center">
        <svg 
          className="absolute left-2 h-4 w-4 text-slate-400 pointer-events-none z-10" 
          fill="none" 
          viewBox="0 0 24 24" 
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <input
          type="date"
          value={dateValue}
          onChange={handleChange}
          min={minDateString}
          max={maxDateString}
          placeholder={placeholder}
          required={required}
          className="w-auto min-w-[140px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 pl-8 pr-2.5 text-sm text-slate-900 shadow-sm transition-all duration-150 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-400"
        />
      </div>
    </div>
  );
};

export default ModernCalendar;
