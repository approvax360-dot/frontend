import SidebarPanel from '../detail/SidebarPanel';
import MOMProgressRail from '../mom/MOMProgressRail';

interface ProgressItem {
  key: string;
  label: string;
  status: 'done' | 'warning' | 'pending';
  hint?: string;
  onClick?: () => void;
}

interface MOMFormSidebarProps {
  progressItems: ProgressItem[];
  saveStatus?: 'idle' | 'saving' | 'saved' | 'error';
  savedAt?: Date | null;
  projectName?: string;
  departmentName?: string;
  meetingDate?: string;
  meetingTime?: string;
  participantCount: number;
  blockCount: number;
  actionItemCount: number;
}

export default function MOMFormSidebar({
  progressItems,
  saveStatus,
  savedAt,
  projectName,
  departmentName,
  meetingDate,
  meetingTime,
  participantCount,
  blockCount,
  actionItemCount,
}: MOMFormSidebarProps) {
  return (
    <aside className="flex w-full flex-shrink-0 flex-col gap-4">
      <SidebarPanel title="Summary" defaultOpen>
        <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
          <li className="flex items-center justify-between gap-3">
            <span>Project</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">{projectName || '—'}</span>
          </li>
          <li className="flex items-center justify-between gap-3">
            <span>Department</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">{departmentName || '—'}</span>
          </li>
          <li className="flex items-center justify-between gap-3">
            <span>Date</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">{meetingDate || '—'}</span>
          </li>
          <li className="flex items-center justify-between gap-3">
            <span>Time</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">{meetingTime || '—'}</span>
          </li>
          <li className="flex items-center justify-between gap-3">
            <span>Participants</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">{participantCount}</span>
          </li>
          <li className="flex items-center justify-between gap-3">
            <span>Discussion blocks</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">{blockCount}</span>
          </li>
          <li className="flex items-center justify-between gap-3">
            <span>Action items</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">{actionItemCount}</span>
          </li>
        </ul>
      </SidebarPanel>

      <MOMProgressRail items={progressItems} saveStatus={saveStatus} savedAt={savedAt} />

      <p className="px-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        Tasks are created automatically after the first approver approves. Action items missing assignee, due date, or
        approver will be skipped with a clear reason.
      </p>
    </aside>
  );
}
