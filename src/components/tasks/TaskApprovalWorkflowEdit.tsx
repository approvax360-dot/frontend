import SearchableUserSelect from '../SearchableUserSelect';

export interface ManualApproverRow {
  id: string;
  approverUserId: string;
  levelOrder: number;
}

export interface ApprovalTemplateOption {
  id: string;
  name: string;
  isActive?: boolean;
  stages?: Array<{ levelOrder: number; approverType: string; approverValue: string }>;
}

interface UserOption {
  id: string;
  name: string;
  email: string;
}

function newRowId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `row-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export interface TaskApprovalWorkflowEditProps {
  locked: boolean;
  lockHint?: string;
  users: UserOption[];
  approvalTemplates: ApprovalTemplateOption[];
  approvalType: string;
  approvalTemplateId: string;
  manualApprovers: ManualApproverRow[];
  onApprovalTypeChange: (value: string) => void;
  onApprovalTemplateIdChange: (value: string) => void;
  onManualApproversChange: (rows: ManualApproverRow[]) => void;
}

export function TaskApprovalWorkflowEdit({
  locked,
  lockHint,
  users,
  approvalTemplates,
  approvalType,
  approvalTemplateId,
  manualApprovers,
  onApprovalTypeChange,
  onApprovalTemplateIdChange,
  onManualApproversChange,
}: TaskApprovalWorkflowEditProps) {
  const addManualApprover = () => {
    const nextOrder =
      manualApprovers.length > 0
        ? Math.max(...manualApprovers.map((a) => a.levelOrder), 0) + 1
        : 1;
    onManualApproversChange([
      ...manualApprovers,
      { id: newRowId(), approverUserId: '', levelOrder: nextOrder },
    ]);
  };

  const removeManualApprover = (rowId: string) => {
    onManualApproversChange(manualApprovers.filter((a) => a.id !== rowId));
  };

  const updateManualApprover = (
    rowId: string,
    field: 'approverUserId' | 'levelOrder',
    value: string | number
  ) => {
    onManualApproversChange(
      manualApprovers.map((a) => (a.id === rowId ? { ...a, [field]: value } : a))
    );
  };

  if (locked) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-600 dark:bg-slate-900/40">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">Approval workflow</p>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          {lockHint ||
            'The approval type and approver list cannot be changed in the current task state.'}
        </p>
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
          Current: <span className="font-semibold capitalize">{approvalType}</span>
          {approvalType === 'predefined' && approvalTemplateId ? (
            <span className="text-slate-500">
              {' '}
              (template: {approvalTemplates.find((t) => t.id === approvalTemplateId)?.name || approvalTemplateId})
            </span>
          ) : null}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          Approval type
        </label>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          You can change this until the task is submitted for approval or completed. Changing type replaces the
          stored approver list for this task.
        </p>
        <div className="mt-3 space-y-2.5">
          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition-all ${
              approvalType === '360'
                ? 'border-violet-500 bg-violet-50/60 shadow-sm dark:border-violet-400 dark:bg-violet-900/20'
                : 'border-slate-200 bg-white hover:border-violet-300 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-violet-600'
            }`}
          >
            <input
              type="radio"
              name="editApprovalType"
              value="360"
              checked={approvalType === '360'}
              onChange={() => {
                onApprovalTypeChange('360');
                onApprovalTemplateIdChange('');
                onManualApproversChange([]);
              }}
              className="mt-0.5 h-4 w-4 flex-shrink-0 border-slate-300 text-violet-600 focus:ring-2 focus:ring-violet-500"
            />
            <div className="min-w-0 flex-1">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">360° approval</span>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Routes approvals automatically along the forward path (reversed for return).
              </p>
            </div>
          </label>

          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition-all ${
              approvalType === 'specific'
                ? 'border-violet-500 bg-violet-50/60 shadow-sm dark:border-violet-400 dark:bg-violet-900/20'
                : 'border-slate-200 bg-white hover:border-violet-300 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-violet-600'
            }`}
          >
            <input
              type="radio"
              name="editApprovalType"
              value="specific"
              checked={approvalType === 'specific'}
              onChange={() => {
                onApprovalTypeChange('specific');
                onApprovalTemplateIdChange('');
                if (manualApprovers.length === 0) {
                  onManualApproversChange([
                    { id: newRowId(), approverUserId: '', levelOrder: 1 },
                  ]);
                }
              }}
              className="mt-0.5 h-4 w-4 flex-shrink-0 border-slate-300 text-violet-600 focus:ring-2 focus:ring-violet-500"
            />
            <div className="min-w-0 flex-1">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">Specific approvers</span>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Choose reviewers and the order in which they approve.
              </p>
            </div>
          </label>

          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition-all ${
              approvalType === 'predefined'
                ? 'border-violet-500 bg-violet-50/60 shadow-sm dark:border-violet-400 dark:bg-violet-900/20'
                : 'border-slate-200 bg-white hover:border-violet-300 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-violet-600'
            }`}
          >
            <input
              type="radio"
              name="editApprovalType"
              value="predefined"
              checked={approvalType === 'predefined'}
              onChange={() => {
                onApprovalTypeChange('predefined');
                onManualApproversChange([]);
              }}
              className="mt-0.5 h-4 w-4 flex-shrink-0 border-slate-300 text-violet-600 focus:ring-2 focus:ring-violet-500"
            />
            <div className="min-w-0 flex-1">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">Predefined template</span>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Use an admin-defined template (stages resolved when the task is sent for approval).
              </p>
            </div>
          </label>

          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition-all ${
              approvalType === 'none'
                ? 'border-violet-500 bg-violet-50/60 shadow-sm dark:border-violet-400 dark:bg-violet-900/20'
                : 'border-slate-200 bg-white hover:border-violet-300 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-violet-600'
            }`}
          >
            <input
              type="radio"
              name="editApprovalType"
              value="none"
              checked={approvalType === 'none'}
              onChange={() => {
                onApprovalTypeChange('none');
                onApprovalTemplateIdChange('');
                onManualApproversChange([]);
              }}
              className="mt-0.5 h-4 w-4 flex-shrink-0 border-slate-300 text-violet-600 focus:ring-2 focus:ring-violet-500"
            />
            <div className="min-w-0 flex-1">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">No approval required</span>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Task can complete without an approval chain.</p>
            </div>
          </label>
        </div>
      </div>

      {approvalType === 'predefined' && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-800/50 dark:bg-indigo-900/20">
          {approvalTemplates.length === 0 ? (
            <p className="text-sm text-indigo-900 dark:text-indigo-200">
              No active templates available. Ask an administrator to configure templates.
            </p>
          ) : (
            <>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Template <span className="text-rose-500">*</span>
              </label>
              <select
                value={approvalTemplateId}
                onChange={(e) => onApprovalTemplateIdChange(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="">— Select a template —</option>
                {approvalTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                    {t.stages?.length ? ` (${t.stages.length} stage${t.stages.length > 1 ? 's' : ''})` : ''}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      )}

      {approvalType === 'specific' && (
        <div className="rounded-xl border border-violet-200 bg-violet-50/30 p-4 dark:border-violet-800/50 dark:bg-violet-900/15">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h4 className="text-sm font-bold text-violet-900 dark:text-violet-200">Approval chain</h4>
              <p className="mt-1 text-xs text-violet-800/80 dark:text-violet-300/80">
                Lower level numbers are reviewed first. An assignee is required for this workflow.
              </p>
            </div>
            <button
              type="button"
              onClick={addManualApprover}
              className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-700 dark:bg-violet-500"
            >
              Add approver
            </button>
          </div>
          <div className="mt-4 space-y-3">
            {manualApprovers.map((row) => (
              <div
                key={row.id}
                className="flex flex-col gap-3 rounded-lg border border-violet-200 bg-white p-3 dark:border-violet-700/50 dark:bg-slate-900/70 sm:flex-row sm:items-end"
              >
                <div className="flex-1">
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                    Approver
                  </label>
                  <SearchableUserSelect
                    users={users}
                    value={row.approverUserId}
                    onChange={(userId) => updateManualApprover(row.id, 'approverUserId', userId || '')}
                    placeholder="Select approver…"
                    className="w-full"
                  />
                </div>
                <div className="w-full sm:w-24">
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                    Level
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={row.levelOrder}
                    onChange={(e) =>
                      updateManualApprover(row.id, 'levelOrder', Number(e.target.value) || 1)
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-center text-sm dark:border-slate-600 dark:bg-slate-800"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeManualApprover(row.id)}
                  className="text-xs font-medium text-red-600 hover:text-red-800 dark:text-red-400"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
