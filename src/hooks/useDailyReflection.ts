import { useMemo } from 'react';
import { getDailyReflection } from '../data/loginReflections';
import type { LoginReflection } from '../types/loginReflection';

export function useDailyReflection(): LoginReflection {
  return useMemo(() => getDailyReflection(), []);
}
