/**
 * Meetings & Decisions V2 — time-first meetings workspace.
 * On by default; set VITE_MEETINGS_V2=false to roll back to legacy /documents screens.
 */
export function isMeetingsV2Enabled(): boolean {
  return import.meta.env.VITE_MEETINGS_V2 !== 'false';
}

/** Flag-aware route helpers so shared pages (compose, session) navigate correctly in both modes. */
export const meetingsHomeRoute = (): string =>
  isMeetingsV2Enabled() ? '/meetings' : '/documents';

export const meetingsListRoute = (): string =>
  isMeetingsV2Enabled() ? '/meetings/all' : '/documents';

export const meetingsCalendarRoute = (): string =>
  isMeetingsV2Enabled() ? '/meetings/calendar' : '/documents';

export const meetingRoute = (id: string): string =>
  isMeetingsV2Enabled() ? `/meetings/${id}` : `/documents/${id}`;

export const meetingLiveRoute = (id: string): string =>
  isMeetingsV2Enabled() ? `/meetings/${id}/live` : `/documents/${id}/session`;

export const meetingEditRoute = (id: string): string =>
  isMeetingsV2Enabled() ? `/meetings/${id}/edit` : `/documents/${id}/edit`;

export const meetingCreateRoute = (): string =>
  isMeetingsV2Enabled() ? '/meetings/new' : '/documents/create-mom';

export const meetingSeriesRoute = (seriesId: string): string =>
  isMeetingsV2Enabled() ? `/meetings/series/${seriesId}` : `/documents/series/${seriesId}`;
