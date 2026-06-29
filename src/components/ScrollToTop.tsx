import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Reset window scroll on route change. SPAs keep scroll position by default, so
 * navigating from a scrolled task list to task detail would land mid/bottom page.
 */
export default function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);

  return null;
}
