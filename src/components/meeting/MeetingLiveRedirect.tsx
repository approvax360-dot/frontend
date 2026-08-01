import { detailPage } from '../detail/styles';

interface MeetingLiveRedirectProps {
  meetingTitle: string;
  onRejoin: () => void;
  onExit: () => void;
}

/** Minimal surface while a meeting is live — full workspace is intentionally hidden. */
export default function MeetingLiveRedirect({
  meetingTitle,
  onRejoin,
  onExit,
}: MeetingLiveRedirectProps) {
  return (
    <div className={`flex min-h-full flex-col items-center justify-center ${detailPage.bgMuted} px-4 py-16`}>
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white px-6 py-8 text-center shadow-sm dark:border-slate-700 dark:bg-slate-900/40">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-900/30 dark:text-red-300">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" aria-hidden />
          Live now
        </span>
        <h1 className="mt-4 text-xl font-semibold text-slate-900 dark:text-slate-100">{meetingTitle}</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          This meeting is in session. Use the live capture view to record decisions and actions.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button type="button" onClick={onRejoin} className={detailPage.btnPrimary}>
            Rejoin session
          </button>
          <button type="button" onClick={onExit} className={detailPage.btnSecondary}>
            Back to meetings
          </button>
        </div>
      </div>
    </div>
  );
}
