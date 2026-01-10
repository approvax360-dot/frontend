/**
 * Working Days Calculator Utility - Frontend
 * 
 * Calculates due dates based on working days, excluding weekends and holidays
 * according to organization settings.
 */

import { addDays } from 'date-fns';

/**
 * Organization working days settings
 */
export interface OrganizationWorkingDaysSettings {
  workingDays: number[]; // Array of working day numbers (0=Sunday, 1=Monday, ..., 6=Saturday)
  holidays: string[];    // Array of holiday dates in ISO format (YYYY-MM-DD)
}

/**
 * Default working days settings (Monday-Friday)
 */
export const DEFAULT_WORKING_DAYS_SETTINGS: OrganizationWorkingDaysSettings = {
  workingDays: [1, 2, 3, 4, 5], // Monday through Friday
  holidays: []
};

/**
 * Check if a given date is a working day according to settings
 */
export const isWorkingDay = (
  date: Date,
  settings: OrganizationWorkingDaysSettings = DEFAULT_WORKING_DAYS_SETTINGS
): boolean => {
  const dayOfWeek = date.getDay(); // 0=Sunday, 6=Saturday
  const dateString = date.toISOString().split('T')[0]; // YYYY-MM-DD format
  
  // Check if it's a configured working day and not a holiday
  const isConfiguredWorkingDay = settings.workingDays.includes(dayOfWeek);
  const isHoliday = settings.holidays.includes(dateString);
  
  return isConfiguredWorkingDay && !isHoliday;
};

/**
 * Calculate due date based on start date and duration in working days
 * 
 * @param startDate - The start date for the calculation
 * @param durationDays - Number of working days needed to complete
 * @param settings - Organization working days settings
 * @returns The calculated due date (last working day needed)
 */
export const calculateDueDate = (
  startDate: Date,
  durationDays: number,
  settings: OrganizationWorkingDaysSettings = DEFAULT_WORKING_DAYS_SETTINGS
): Date => {
  // Validate inputs
  if (durationDays <= 0) {
    throw new Error('Duration must be greater than 0');
  }

  // Start from the provided start date
  let currentDate = new Date(startDate);
  currentDate.setHours(0, 0, 0, 0); // Normalize to start of day
  
  let workingDaysAdded = 0;
  const maxIterations = durationDays * 3; // Safety limit (assuming worst case: 2 days off per working day)
  let iterations = 0;

  // If start date itself is a working day, count it
  if (isWorkingDay(currentDate, settings)) {
    workingDaysAdded++;
  }

  // Keep adding days until we reach the required working days
  while (workingDaysAdded < durationDays && iterations < maxIterations) {
    currentDate = addDays(currentDate, 1);
    iterations++;
    
    if (isWorkingDay(currentDate, settings)) {
      workingDaysAdded++;
    }
  }

  if (iterations >= maxIterations) {
    console.warn(
      `Working days calculation reached max iterations (${maxIterations}). ` +
      `This might indicate an issue with organization settings.`
    );
  }

  return currentDate;
};

/**
 * Calculate the number of working days between two dates
 * 
 * @param startDate - Start date
 * @param endDate - End date
 * @param settings - Organization working days settings
 * @returns Number of working days between the dates (inclusive)
 */
export const countWorkingDaysBetween = (
  startDate: Date,
  endDate: Date,
  settings: OrganizationWorkingDaysSettings = DEFAULT_WORKING_DAYS_SETTINGS
): number => {
  let currentDate = new Date(startDate);
  currentDate.setHours(0, 0, 0, 0);
  
  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);
  
  let workingDaysCount = 0;
  const maxIterations = 1000; // Safety limit
  let iterations = 0;

  while (currentDate <= end && iterations < maxIterations) {
    if (isWorkingDay(currentDate, settings)) {
      workingDaysCount++;
    }
    currentDate = addDays(currentDate, 1);
    iterations++;
  }

  return workingDaysCount;
};

/**
 * Adjust a date to the next working day if it falls on a non-working day
 * 
 * @param date - The date to adjust
 * @param settings - Organization working days settings
 * @returns The adjusted date (same date if already a working day, next working day otherwise)
 */
export const adjustToNextWorkingDay = (
  date: Date,
  settings: OrganizationWorkingDaysSettings = DEFAULT_WORKING_DAYS_SETTINGS
): Date => {
  let currentDate = new Date(date);
  currentDate.setHours(0, 0, 0, 0);
  
  const maxIterations = 10; // Maximum 10 days to find next working day
  let iterations = 0;

  while (!isWorkingDay(currentDate, settings) && iterations < maxIterations) {
    currentDate = addDays(currentDate, 1);
    iterations++;
  }

  if (iterations >= maxIterations) {
    console.warn(
      `Could not find a working day within ${maxIterations} days. ` +
      `Returning original date.`
    );
    return date;
  }

  return currentDate;
};

/**
 * Format date to YYYY-MM-DD string
 */
export const formatDateToISO = (date: Date): string => {
  return date.toISOString().split('T')[0];
};

/**
 * Validate working days configuration
 * Ensures at least one working day is configured
 */
export const validateWorkingDaysConfig = (
  settings: OrganizationWorkingDaysSettings
): boolean => {
  return settings.workingDays.length > 0;
};

/**
 * Get day name from day number
 */
export const getDayName = (dayNumber: number): string => {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[dayNumber] || 'Unknown';
};

/**
 * Get short day name from day number
 */
export const getShortDayName = (dayNumber: number): string => {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return days[dayNumber] || '?';
};







