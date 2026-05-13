import { useEffect, useRef, useCallback } from 'react';

type Status = 'idle' | 'saving' | 'saved' | 'error';

export interface AutosaveOptions<T> {
  /** Stable key for localStorage backup (e.g. `mom:create:draft` or `mom:edit:<id>`) */
  storageKey: string;
  /** Current value to autosave. Pass an empty/initial value to disable. */
  value: T;
  /** Whether autosave is active. Defaults to true. */
  enabled?: boolean;
  /** Delay before persisting after last change (ms). Defaults to 1500. */
  debounceMs?: number;
  /** Optional async writer (e.g. PUT to backend). If omitted, only localStorage is used. */
  onSave?: (value: T) => Promise<void> | void;
  /** Called on every status change (idle/saving/saved/error). */
  onStatusChange?: (status: Status, savedAt: Date | null) => void;
  /** Custom equality test. Defaults to JSON.stringify comparison. */
  isEqual?: (a: T, b: T) => boolean;
}

/**
 * useAutosave
 * - Debounced autosave to localStorage and (optional) backend.
 * - Restore-on-return is exposed via `restoreFromBackup` for callers to invoke once.
 */
export function useAutosave<T>({
  storageKey,
  value,
  enabled = true,
  debounceMs = 1500,
  onSave,
  onStatusChange,
  isEqual,
}: AutosaveOptions<T>) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<string | null>(null);
  const lastSavedAtRef = useRef<Date | null>(null);

  const eq = useCallback(
    (a: T, b: T) => (isEqual ? isEqual(a, b) : JSON.stringify(a) === JSON.stringify(b)),
    [isEqual]
  );

  const setStatus = useCallback(
    (status: Status) => {
      onStatusChange?.(status, lastSavedAtRef.current);
    },
    [onStatusChange]
  );

  useEffect(() => {
    if (!enabled) return;

    const serialized = JSON.stringify(value);
    if (serialized === lastSavedRef.current) return;

    if (timerRef.current) clearTimeout(timerRef.current);

    timerRef.current = setTimeout(async () => {
      try {
        setStatus('saving');
        try {
          window.localStorage.setItem(storageKey, serialized);
        } catch {
          // localStorage may fail (quota / private mode); ignore
        }
        if (onSave) {
          await onSave(value);
        }
        lastSavedRef.current = serialized;
        lastSavedAtRef.current = new Date();
        setStatus('saved');
      } catch {
        setStatus('error');
      }
    }, debounceMs);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, enabled, storageKey, debounceMs]);

  /** Restore the most recent locally-cached value (if any). */
  const restoreFromBackup = useCallback((): T | null => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }, [storageKey]);

  /** Drop the cached value (call on successful explicit save). */
  const clearBackup = useCallback(() => {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
    lastSavedRef.current = null;
  }, [storageKey]);

  return { restoreFromBackup, clearBackup, isEqualToLast: (v: T) => eq(v, value) };
}
