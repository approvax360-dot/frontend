import { useEffect } from 'react';

export interface MeetingKeyboardHandlers {
  onNextTopic: () => void;
  onPrevTopic: () => void;
  onToggleDiscussed: () => void;
  onFocusAction: () => void;
  onFocusDecision: () => void;
  onFocusNewTopic: () => void;
  onFocusParking?: () => void;
  onShowShortcuts?: () => void;
  onOpenCommandPalette?: () => void;
  onSaveAndNext?: () => void;
}

interface UseMeetingKeyboardOptions extends MeetingKeyboardHandlers {
  enabled?: boolean;
  allowInTextarea?: boolean;
}

export function useMeetingKeyboard({
  enabled = true,
  allowInTextarea = false,
  onNextTopic,
  onPrevTopic,
  onToggleDiscussed,
  onFocusAction,
  onFocusDecision,
  onFocusNewTopic,
  onFocusParking,
  onShowShortcuts,
  onOpenCommandPalette,
  onSaveAndNext,
}: UseMeetingKeyboardOptions) {
  useEffect(() => {
    if (!enabled) return;

    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const inField =
        tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable;

      if (inField) {
        if (allowInTextarea && tag === 'TEXTAREA' && e.ctrlKey && e.key === 'Enter') {
          e.preventDefault();
          onSaveAndNext?.();
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && onOpenCommandPalette) {
          e.preventDefault();
          onOpenCommandPalette();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && onOpenCommandPalette) {
        e.preventDefault();
        onOpenCommandPalette();
        return;
      }

      if (e.key === '/' && onOpenCommandPalette) {
        e.preventDefault();
        onOpenCommandPalette();
        return;
      }

      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        onNextTopic();
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        onPrevTopic();
      } else if (e.key === ' ') {
        e.preventDefault();
        onToggleDiscussed();
      } else if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        onFocusAction();
      } else if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        onFocusDecision();
      } else if (e.key === 'n' || e.key === 'N' || e.key === 't' || e.key === 'T') {
        e.preventDefault();
        onFocusNewTopic();
      } else if ((e.key === 'p' || e.key === 'P') && onFocusParking) {
        e.preventDefault();
        onFocusParking();
      } else if (e.key === '?' && onShowShortcuts) {
        e.preventDefault();
        onShowShortcuts();
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [
    enabled,
    allowInTextarea,
    onNextTopic,
    onPrevTopic,
    onToggleDiscussed,
    onFocusAction,
    onFocusDecision,
    onFocusNewTopic,
    onFocusParking,
    onShowShortcuts,
    onOpenCommandPalette,
    onSaveAndNext,
  ]);
}
