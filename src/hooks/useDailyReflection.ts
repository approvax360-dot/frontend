import { useEffect, useMemo, useState } from 'react';
import { getDailyReflection, getDayIndex } from '../data/loginReflections';
import type { LoginReflection } from '../types/loginReflection';

const MS_PER_DAY = 86_400_000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function msUntilNextIstMidnight(now = new Date()): number {
  const istMs = now.getTime() + IST_OFFSET_MS;
  const nextMidnightIst = Math.ceil(istMs / MS_PER_DAY) * MS_PER_DAY;
  return nextMidnightIst - istMs;
}

export function useDailyReflection(): LoginReflection {
  const [dayIndex, setDayIndex] = useState(() => getDayIndex());

  useEffect(() => {
    const refresh = () => setDayIndex(getDayIndex());
    const timer = window.setTimeout(refresh, msUntilNextIstMidnight() + 250);

    return () => window.clearTimeout(timer);
  }, [dayIndex]);

  return useMemo(() => getDailyReflection(undefined, new Date()), [dayIndex]);
}
