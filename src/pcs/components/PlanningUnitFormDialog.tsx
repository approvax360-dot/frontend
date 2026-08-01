import { useState } from 'react';
import type { PlanningUnitTreeNode, PlanningUnitType } from '../types';
import { cn } from '../../lib/cn';

const STATUS_LABELS: Record<string, string> = {
  planned: 'Planned',
  active: 'Active',
  complete: 'Complete',
  on_hold: 'On hold',
};

interface PlanningUnitFormDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  types: PlanningUnitType[];
  parentNode?: PlanningUnitTreeNode | null;
  initial?: PlanningUnitTreeNode | null;
  saving?: boolean;
  onClose: () => void;
  onSubmit: (values: {
    code: string;
    name: string;
    planningUnitTypeId: string;
    status?: string;
  }) => void;
}

export default function PlanningUnitFormDialog({
  open,
  mode,
  types,
  parentNode,
  initial,
  saving,
  onClose,
  onSubmit,
}: PlanningUnitFormDialogProps) {
  const [code, setCode] = useState(initial?.code ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [planningUnitTypeId, setPlanningUnitTypeId] = useState(
    initial?.planningUnitTypeId ?? types[0]?.id ?? ''
  );
  const [status, setStatus] = useState(initial?.status ?? 'planned');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ code: code.trim(), name: name.trim(), planningUnitTypeId, status });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        className="w-full max-w-md rounded-lg border border-border-subtle bg-surface p-6 shadow-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pu-form-title"
      >
        <h2 id="pu-form-title" className="text-section font-semibold text-ink-primary">
          {mode === 'create'
            ? parentNode
              ? `Add child under ${parentNode.name}`
              : 'Add Planning Unit'
            : 'Edit Planning Unit'}
        </h2>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-caption font-medium text-ink-secondary">Type</label>
            <select
              value={planningUnitTypeId}
              onChange={(e) => setPlanningUnitTypeId(e.target.value)}
              className="mt-1 w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-body focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
              required
              disabled={mode === 'edit'}
            >
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-caption font-medium text-ink-secondary">Code</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="mt-1 w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-body focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
              placeholder="T-A, F12, CLUSTER-1"
              required
            />
          </div>

          <div>
            <label className="block text-caption font-medium text-ink-secondary">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-body focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
              placeholder="Tower A, Floor 12"
              required
            />
          </div>

          <div>
            <label className="block text-caption font-medium text-ink-secondary">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mt-1 w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-body focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
            >
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-4 py-2 text-caption font-medium text-ink-secondary hover:bg-surface-sunken"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !code.trim() || !name.trim() || !planningUnitTypeId}
              className={cn(
                'rounded-md bg-primary px-4 py-2 text-caption font-medium text-white',
                'hover:bg-primary-hover disabled:opacity-50'
              )}
            >
              {saving ? 'Saving…' : mode === 'create' ? 'Create' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
