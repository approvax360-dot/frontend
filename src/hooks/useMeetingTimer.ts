import { useEffect, useState } from 'react';
import { formatElapsedMinutes } from '../utils/meetingSessionState';

/** Live elapsed time label; ticks every 30s from meetingStartedAt. */
export function useMeetingTimer(meetingStartedAt: string | null | undefined): string {
  const [label, setLabel] = useState(() => formatElapsedMinutes(meetingStartedAt));

  useEffect(() => {
    setLabel(formatElapsedMinutes(meetingStartedAt));
    if (!meetingStartedAt) return undefined;

    const id = window.setInterval(() => {
      setLabel(formatElapsedMinutes(meetingStartedAt));
    }, 30_000);

    return () => window.clearInterval(id);
  }, [meetingStartedAt]);

  return label;
}
