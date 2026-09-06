import { useState } from 'react';
import SearchableUserSelect from '../SearchableUserSelect';
import SearchableSelect from '../SearchableSelect';
import ModernCalendar from '../shared/ModernCalendar';
import { detailPage } from '../detail/styles';
import type { NoteItem, NotePerson } from '../../types/notes';
import { toDateInput, toDatePayload } from '../../utils/notes';

interface ProjectOption {
  id: string;
  name: string;
  isArchived?: boolean;
}

interface ConvertToTaskSheetProps {
  item: NoteItem;
  users: NotePerson[];
  projects: ProjectOption[];
  submitting: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    description: string;
    projectId: string;
    assigneeId: string | null;
    dueDate: string | null;
    approvalType: '360';
  }) => Promise<void>;
}

export default function ConvertToTaskSheet({
  item,
  users,
  projects,
  submitting,
  error,
  onClose,
  onSubmit,
}: ConvertToTaskSheetProps) {
  const [title, setTitle] = useState(item.text.trim());
  const [description, setDescription] = useState(item.text.trim());
  const [projectId, setProjectId] = useState<string | null>(null);
  const [assigneeId, setAssigneeId] = useState<string | null>(item.assigneeId);
  const [dueDate, setDueDate] = useState<Date | null>(toDateInput(item.dueDate));
  const [attempted, setAttempted] = useState(false);

  const projectOptions = projects
    .filter((project) => !project.isArchived)
    .map((project) => ({ id: project.id, label: project.name }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setAttempted(true);
    if (!title.trim() || !projectId) return;
    await onSubmit({
      title: title.trim(),
      description: description.trim(),
      projectId,
      assigneeId,
      dueDate: toDatePayload(dueDate),
      approvalType: '360',
    });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center">
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/30"
        aria-label="Close"
        onClick={onClose}
      />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 flex max-h-[92vh] w-full flex-col overflow-auto rounded-t-2xl border border-slate-200 bg-white px-5 py-5 dark:border-slate-700 dark:bg-slate-900 sm:max-w-[420px] sm:rounded-xl sm:px-6"
        role="dialog"
        aria-labelledby="convert-task-title"
      >
        <h2 id="convert-task-title" className="text-[17px] font-semibold text-slate-900 dark:text-slate-100">
          Create Task
        </h2>

        <label className={`${detailPage.fieldLabel} mt-5`} htmlFor="note-task-title">
          Task
        </label>
        <input
          id="note-task-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className={`${detailPage.fieldInput} mt-1.5${attempted && !title.trim() ? ' border-red-300 dark:border-red-700' : ''}`}
        />

        <label className={`${detailPage.fieldLabel} mt-4`}>Project</label>
        <div className="mt-1.5">
          <SearchableSelect
            options={projectOptions}
            value={projectId}
            onChange={setProjectId}
            placeholder="Select project"
            hasError={attempted && !projectId}
          />
        </div>

        <label className={`${detailPage.fieldLabel} mt-4`} htmlFor="note-task-description">
          Description
        </label>
        <textarea
          id="note-task-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          className={`${detailPage.fieldTextarea} mt-1.5`}
        />

        <label className={`${detailPage.fieldLabel} mt-4`}>Type</label>
        <p className="mt-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">360° Approval</p>

        <label className={`${detailPage.fieldLabel} mt-4`}>Assignee</label>
        <div className="mt-1.5">
          <SearchableUserSelect
            users={users}
            value={assigneeId}
            onChange={setAssigneeId}
            placeholder="Select person"
          />
        </div>

        <label className={`${detailPage.fieldLabel} mt-4`}>Due date</label>
        <div className="mt-1.5">
          <ModernCalendar value={dueDate} onChange={setDueDate} placeholder="Select date" />
        </div>

        {error && <p className="mt-3 text-sm text-status-critical">{error}</p>}

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={detailPage.btnSecondary} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className={detailPage.btnPrimary} disabled={submitting}>
            {submitting ? 'Creating…' : 'Create Task'}
          </button>
        </div>
      </form>
    </div>
  );
}
