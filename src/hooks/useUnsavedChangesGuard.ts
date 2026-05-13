import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

interface Options {
  /** Whether the form is dirty (has unsaved changes). */
  when: boolean;
  /** Message to show in confirm dialog (also used as beforeunload prompt). */
  message?: string;
}

/**
 * useUnsavedChangesGuard
 * - Blocks browser tab close / refresh via `beforeunload`.
 * - Intercepts in-app navigation by patching history.pushState / popState.
 *   (react-router v6 doesn't expose `usePrompt` anymore, so this is a pragmatic guard.)
 */
export function useUnsavedChangesGuard({ when, message = 'You have unsaved changes. Leave anyway?' }: Options) {
  const navigate = useNavigate();
  const location = useLocation();
  const skipRef = useRef(false);

  // Browser-level guard (refresh / tab close)
  useEffect(() => {
    if (!when) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Modern browsers ignore custom text but still show a generic prompt.
      e.returnValue = message;
      return message;
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [when, message]);

  // In-app guard via popstate (back/forward buttons)
  useEffect(() => {
    if (!when) return;
    const handler = () => {
      if (skipRef.current) return;
      // Re-confirm: if the user cancels, push the current path back.
      const ok = window.confirm(message);
      if (!ok) {
        // Re-push current location to undo the back navigation
        window.history.pushState(null, '', location.pathname + location.search);
      } else {
        skipRef.current = true;
      }
    };
    window.history.pushState(null, '', location.pathname + location.search);
    window.addEventListener('popstate', handler);
    return () => window.removeEventListener('popstate', handler);
  }, [when, message, location.pathname, location.search]);

  /**
   * Programmatic safe-navigate. Use this in your buttons/links instead of `navigate(...)`
   * when you want the unsaved-changes confirm to fire.
   */
  const safeNavigate = (to: string | number) => {
    if (when && !skipRef.current) {
      const ok = window.confirm(message);
      if (!ok) return;
    }
    skipRef.current = true;
    if (typeof to === 'number') navigate(to);
    else navigate(to);
  };

  return { safeNavigate };
}
