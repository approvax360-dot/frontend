import { useEffect, useState, useRef } from 'react';

interface ScrollProgress {
  progress: number; // 0 to 1
  direction: 'up' | 'down';
  velocity: number;
}

// Resistance mapping - creates inevitability instead of smoothness
export function applyResistance(progress: number, factor: number): number {
  return progress * factor;
}

// Directional lag - backward motion lags by 10-15%
export function directionalProgress(
  progress: number,
  direction: 'up' | 'down'
): number {
  if (direction === 'up') {
    return Math.max(0, progress - 0.12); // 12% lag on backward
  }
  return progress; // Forward is immediate
}

// Direction tracking with hysteresis to prevent jitter
const DIRECTION_THRESHOLD = 2; // pixels
const HYSTERESIS_DURATION = 50; // ms

export function useScrollProgress(sectionRef: React.RefObject<HTMLElement>): ScrollProgress {
  const [progress, setProgress] = useState(0);
  const [direction, setDirection] = useState<'up' | 'down'>('down');
  const [velocity, setVelocity] = useState(0);
  const lastScrollY = useRef(0);
  const lastTime = useRef(Date.now());
  const directionLock = useRef<'up' | 'down' | null>(null);
  const directionLockTime = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      if (!sectionRef.current) return;

      const rect = sectionRef.current.getBoundingClientRect();
      const sectionTop = rect.top + window.scrollY;
      const sectionHeight = rect.height;
      const currentScroll = window.scrollY;
      const viewportHeight = window.innerHeight;

      // Calculate progress (0 to 1)
      const scrollStart = sectionTop - viewportHeight;
      const scrollEnd = sectionTop + sectionHeight;
      const scrollRange = scrollEnd - scrollStart;
      const currentProgress = Math.max(
        0,
        Math.min(1, (currentScroll - scrollStart) / scrollRange)
      );

      // Calculate direction with hysteresis
      const currentScrollY = window.scrollY;
      const scrollDelta = currentScrollY - lastScrollY.current;
      const now = Date.now();

      // Check if we should unlock direction
      if (directionLock.current && now - directionLockTime.current > HYSTERESIS_DURATION) {
        directionLock.current = null;
      }

      let newDirection: 'up' | 'down';
      if (directionLock.current) {
        // Use locked direction
        newDirection = directionLock.current;
      } else if (Math.abs(scrollDelta) > DIRECTION_THRESHOLD) {
        // Significant movement - lock direction
        newDirection = scrollDelta > 0 ? 'down' : 'up';
        directionLock.current = newDirection;
        directionLockTime.current = now;
      } else {
        // Small movement - use last known direction
        newDirection = direction;
      }

      setDirection(newDirection);

      // Calculate velocity
      const timeDelta = now - lastTime.current;
      const scrollDeltaAbs = Math.abs(scrollDelta);
      const newVelocity = timeDelta > 0 ? scrollDeltaAbs / timeDelta : 0;
      setVelocity(newVelocity);

      setProgress(currentProgress);
      lastScrollY.current = currentScrollY;
      lastTime.current = now;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll(); // Initial call

    return () => window.removeEventListener('scroll', handleScroll);
  }, [sectionRef, direction]);

  return { progress, direction, velocity };
}

// Helper to clamp and normalize scroll progress for a section
export function useSectionScrollProgress(
  sectionRef: React.RefObject<HTMLElement>,
  sectionHeight: number = 1000
): number {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      if (!sectionRef.current) return;

      const rect = sectionRef.current.getBoundingClientRect();
      const sectionTop = rect.top + window.scrollY;
      const viewportHeight = window.innerHeight;
      const scrollStart = sectionTop - viewportHeight;
      const scrollEnd = sectionTop + sectionHeight;
      const scrollRange = scrollEnd - scrollStart;

      const currentScroll = window.scrollY;
      const rawProgress = (currentScroll - scrollStart) / scrollRange;
      const clampedProgress = Math.max(0, Math.min(1, rawProgress));

      setProgress(clampedProgress);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener('scroll', handleScroll);
  }, [sectionRef, sectionHeight]);

  return progress;
}

// Linear interpolation helper (only use with resisted progress)
export function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}
