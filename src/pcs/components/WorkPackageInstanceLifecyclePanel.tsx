import { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import {
  transitionActionLabel,
  useInstanceTransitions,
  useTransitionWorkPackageInstance,
  useUpdateWorkPackageInstance,
} from '../hooks/usePcsQueries';
import type { PcsLifecycleStatus, WorkPackageInstance } from '../types';
import { LIFECYCLE_LABELS } from '../types';
import { cn } from '../../lib/cn';

function toDateInputValue(iso?: string | null): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700',
  planned: 'bg-blue-100 text-blue-800',
  ready: 'bg-green-100 text-green-800',
  in_progress: 'bg-indigo-100 text-indigo-800',
  blocked: 'bg-red-100 text-red-800',
  completed: 'bg-purple-100 text-purple-800',
  verified: 'bg-emerald-100 text-emerald-900',
};

interface WorkPackageInstanceLifecyclePanelProps {
  projectId: string;
  instance: WorkPackageInstance;
  workItemCount: number;
}

export default function WorkPackageInstanceLifecyclePanel({
  projectId,
  instance,
  workItemCount,
}: WorkPackageInstanceLifecyclePanelProps) {
  const { data: transitions, isLoading: transitionsLoading } = useInstanceTransitions(
    projectId,
    instance.id
  );
  const updateInstance = useUpdateWorkPackageInstance(projectId, instance.id);
  const transition = useTransitionWorkPackageInstance(projectId, instance.id);

  const [plannedStart, setPlannedStart] = useState(toDateInputValue(instance.plannedStart));
  const [plannedFinish, setPlannedFinish] = useState(toDateInputValue(instance.plannedFinish));
  const [transitionError, setTransitionError] = useState<string | null>(null);
  const [datesSaved, setDatesSaved] = useState(false);

  useEffect(() => {
    setPlannedStart(toDateInputValue(instance.plannedStart));
    setPlannedFinish(toDateInputValue(instance.plannedFinish));
    setTransitionError(null);
    setDatesSaved(false);
  }, [instance.id, instance.plannedStart, instance.plannedFinish]);

  const status = instance.lifecycleStatus as PcsLifecycleStatus;
  const canEditDates = status === 'draft' || status === 'planned';

  const saveDates = async () => {
    setTransitionError(null);
    if (!plannedStart || !plannedFinish) {
      setTransitionError('Planned start and finish dates are required');
      return;
    }
    await updateInstance.mutateAsync({
      plannedStart: `${plannedStart}T00:00:00.000Z`,
      plannedFinish: `${plannedFinish}T00:00:00.000Z`,
    });
    setDatesSaved(true);
  };

  const runTransition = async (toStatus: PcsLifecycleStatus) => {
    setTransitionError(null);
    try {
      const body: Parameters<typeof transition.mutateAsync>[0] = { toStatus };

      if (toStatus === 'in_progress') {
        body.hasStartSignal = true;
      }
      if (toStatus === 'verified') {
        body.hasReviewerSignOff = true;
      }

      await transition.mutateAsync(body);
    } catch (err) {
      const msg = isAxiosError(err)
        ? (err.response?.data as { error?: string })?.error ?? 'Transition failed'
        : 'Transition failed';
      setTransitionError(msg);
    }
  };

  const allowed = transitions?.allowed ?? [];

  return (
    <div className="rounded-lg border border-border-subtle bg-surface-sunken/30 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-caption font-semibold uppercase text-ink-caption">Lifecycle</span>
        <span
          className={cn(
            'rounded px-2 py-0.5 text-caption font-medium capitalize',
            STATUS_STYLES[status] ?? 'bg-surface-sunken'
          )}
        >
          {LIFECYCLE_LABELS[status] ?? status.replace('_', ' ')}
        </span>
        <span className="text-caption text-ink-caption">
          Readiness: {instance.readinessState.replace('_', ' ')}
        </span>
        <span className="text-caption text-ink-caption">
          {workItemCount} Work Item{workItemCount === 1 ? '' : 's'}
        </span>
      </div>

      {canEditDates && (
        <div className="mt-4 space-y-3">
          <p className="text-caption text-ink-caption">
            Set planned dates before committing to <strong>Planned</strong> (requires ≥1 Work Item).
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-caption font-medium text-ink-secondary">
                Planned start
              </label>
              <input
                type="date"
                value={plannedStart}
                onChange={(e) => {
                  setPlannedStart(e.target.value);
                  setDatesSaved(false);
                }}
                className="mt-1 w-full rounded-md border border-border-subtle px-3 py-2 text-body"
              />
            </div>
            <div>
              <label className="block text-caption font-medium text-ink-secondary">
                Planned finish
              </label>
              <input
                type="date"
                value={plannedFinish}
                onChange={(e) => {
                  setPlannedFinish(e.target.value);
                  setDatesSaved(false);
                }}
                className="mt-1 w-full rounded-md border border-border-subtle px-3 py-2 text-body"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={saveDates}
            disabled={updateInstance.isLoading}
            className="rounded-md border border-border-subtle bg-surface px-3 py-1.5 text-caption font-medium hover:bg-surface-sunken disabled:opacity-50"
          >
            {updateInstance.isLoading ? 'Saving…' : datesSaved ? 'Dates saved' : 'Save dates'}
          </button>
        </div>
      )}

      {!canEditDates && (instance.plannedStart || instance.plannedFinish) && (
        <p className="mt-3 text-caption text-ink-secondary">
          Planned: {toDateInputValue(instance.plannedStart) || '—'} →{' '}
          {toDateInputValue(instance.plannedFinish) || '—'}
        </p>
      )}

      <div className="mt-4">
        <p className="text-caption font-medium text-ink-secondary">Transitions</p>
        {transitionsLoading ? (
          <p className="mt-2 text-caption text-ink-caption">Loading…</p>
        ) : allowed.length === 0 ? (
          <p className="mt-2 text-caption text-ink-caption">No transitions available.</p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
            {allowed.map((to) => (
              <button
                key={to}
                type="button"
                onClick={() => runTransition(to)}
                disabled={transition.isLoading}
                className={cn(
                  'rounded-md px-3 py-1.5 text-caption font-medium transition-colors',
                  to === 'blocked'
                    ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                    : 'bg-primary text-white hover:bg-primary-hover',
                  'disabled:opacity-50'
                )}
              >
                {transition.isLoading ? '…' : transitionActionLabel(to)}
              </button>
            ))}
          </div>
        )}
      </div>

      {transitionError && (
        <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-caption text-red-800">
          {transitionError}
        </div>
      )}
    </div>
  );
}
