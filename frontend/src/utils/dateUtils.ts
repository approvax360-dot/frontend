import { format } from 'date-fns';

/**
 * Safely parse a date string and return a Date object or null
 */
export const safeParseDate = (value: string | null | undefined): Date | null => {
  if (!value) return null;
  try {
    const date = new Date(value);
    return isNaN(date.getTime()) ? null : date;
  } catch {
    return null;
  }
};

/**
 * Safely format a date string using date-fns format
 */
export const safeFormatDate = (
  value: string | null | undefined,
  formatString: string = 'MMM dd, yyyy'
): string => {
  const date = safeParseDate(value);
  if (!date) return '—';
  try {
    return format(date, formatString);
  } catch {
    return '—';
  }
};

/**
 * Safely format a date to locale string
 */
export const safeToLocaleDateString = (
  value: string | null | undefined,
  options?: Intl.DateTimeFormatOptions
): string => {
  const date = safeParseDate(value);
  if (!date) return '—';
  try {
    return date.toLocaleDateString('en-US', options);
  } catch {
    return '—';
  }
};

/**
 * Safely format a date to locale string with time
 */
export const safeToLocaleString = (
  value: string | null | undefined,
  options?: Intl.DateTimeFormatOptions
): string => {
  const date = safeParseDate(value);
  if (!date) return '—';
  try {
    return date.toLocaleString('en-US', options);
  } catch {
    return '—';
  }
};

