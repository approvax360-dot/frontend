import { useEffect } from 'react';

interface UseAuthorKeyboardOptions {
  enabled?: boolean;
  onOpenCommandPalette?: () => void;
}

/** Author-mode shortcuts: Ctrl+K command palette, / when not in a field. */
export function useAuthorKeyboard({
  enabled = true,
  onOpenCommandPalette,
}: UseAuthorKeyboardOptions) {
  useEffect(() => {
    if (!enabled || !onOpenCommandPalette) return;

    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const inField =
        tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenCommandPalette();
        return;
      }

      if (!inField && e.key === '/') {
        e.preventDefault();
        onOpenCommandPalette();
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [enabled, onOpenCommandPalette]);
}
