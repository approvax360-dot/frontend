import { useEffect, useState } from 'react';
import api from '../../services/api';

interface PreviousMeetingOption {
  id: string;
  title: string;
  sequenceNumber: number;
  meetingDate?: string | null;
  status: string;
}

interface CarryForwardCandidate {
  id: string;
  candidateType?: 'action' | 'topic';
  title: string;
  description?: string | null;
  displayNumber?: string;
  documentId: string;
  taskId?: string | null;
  assignedTo?: { id: string; name: string; email: string } | null;
  reportTo?: { id: string; name: string; email: string } | null;
  dueDate?: string | null;
  priority?: string | null;
  parentAgendaItem?: { title: string } | null;
  sourceDocument?: {
    id: string;
    title: string;
    sequenceNumber: number;
    meetingDate?: string | null;
  };
  isCarriedForward?: boolean;
}

export interface ContinuationValue {
  parentMeetingId?: string;
  continuationType?: string;
  carryForwardItems?: Array<{ agendaItemId: string; documentId: string }>;
}

interface Props {
  /** Current value */
  value: ContinuationValue;
  onChange: (next: ContinuationValue) => void;
  /** Project to filter previous meetings */
  projectId?: string;
  /** MOM document type id (so we only show MOMs as candidates) */
  documentTypeId?: string;
  /** When editing, exclude the current document from the picker */
  excludeDocumentId?: string;
  /** Optional: hide the section entirely (e.g. when meeting type isn't review/board) */
  visible?: boolean;
  /** Disable while loading parent context */
  disabled?: boolean;
}

const CONTINUATION_TYPES: Array<{ value: string; label: string }> = [
  { value: '', label: 'Select continuation type…' },
  { value: 'follow_up', label: 'Follow-up' },
  { value: 'periodic_review', label: 'Periodic Review' },
  { value: 'board_continuation', label: 'Board Continuation' },
];

export default function ContinuationFromSection({
  value,
  onChange,
  projectId,
  documentTypeId,
  excludeDocumentId,
  visible = true,
  disabled = false,
}: Props) {
  const [previousMeetings, setPreviousMeetings] = useState<PreviousMeetingOption[]>([]);
  const [loadingPrev, setLoadingPrev] = useState(false);
  const [prevLoadError, setPrevLoadError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<CarryForwardCandidate[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [parentSummary, setParentSummary] = useState<{ title: string; date?: string | null } | null>(null);

  const validProjectId = projectId && projectId !== 'all' ? projectId : '';

  // Load previous meetings (same project + same document type) once we have those.
  useEffect(() => {
    if (!visible || !validProjectId || !documentTypeId) {
      setPreviousMeetings([]);
      setPrevLoadError(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoadingPrev(true);
      setPrevLoadError(null);
      try {
        const params = new URLSearchParams({ purpose: 'continuation' });
        if (excludeDocumentId) params.set('excludeDocumentId', excludeDocumentId);
        const res = await api.get(
          `/documents/project/${validProjectId}/type/${documentTypeId}?${params.toString()}`
        );
        if (cancelled) return;
        const list = (Array.isArray(res.data) ? res.data : []).map((d: any) => ({
          id: d.id,
          title: d.title,
          sequenceNumber: d.sequenceNumber,
          meetingDate: d.meetingDate,
          status: d.status,
        }));
        setPreviousMeetings(list);
      } catch (err: unknown) {
        if (cancelled) return;
        const message =
          (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
          'Could not load previous meetings';
        setPrevLoadError(message);
        setPreviousMeetings([]);
      } finally {
        if (!cancelled) setLoadingPrev(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, validProjectId, documentTypeId, excludeDocumentId]);

  // Load carry-forward candidates whenever parent changes
  useEffect(() => {
    if (!value.parentMeetingId) {
      setCandidates([]);
      setParentSummary(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoadingCandidates(true);
      try {
        const res = await api.get(
          `/documents/${value.parentMeetingId}/carry-forward-candidates?scope=series`
        );
        if (cancelled) return;
        const items = (res.data?.candidates || []) as CarryForwardCandidate[];
        const pending = (res.data?.pendingCarryForwardItems || []) as Array<{
          agendaItemId: string;
          documentId: string;
        }>;
        setCandidates(items);
        setParentSummary({
          title: res.data?.sourceDocument?.title || '',
          date: res.data?.sourceDocument?.meetingDate || null,
        });
        if (pending.length > 0 && !(value.carryForwardItems?.length)) {
          onChange({
            ...value,
            carryForwardItems: pending.map((p) => ({
              agendaItemId: p.agendaItemId,
              documentId: p.documentId,
            })),
          });
        }
      } catch {
        setCandidates([]);
      } finally {
        if (!cancelled) setLoadingCandidates(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [value.parentMeetingId]);

  if (!visible) return null;

  const selectedIds = new Set((value.carryForwardItems || []).map((c) => c.agendaItemId));

  const toggleCandidate = (candidate: CarryForwardCandidate) => {
    if (!value.parentMeetingId) return;
    const exists = selectedIds.has(candidate.id);
    const next = exists
      ? (value.carryForwardItems || []).filter((c) => c.agendaItemId !== candidate.id)
      : [
          ...(value.carryForwardItems || []),
          { agendaItemId: candidate.id, documentId: candidate.documentId },
        ];
    onChange({ ...value, carryForwardItems: next });
  };

  const importAll = () => {
    if (!value.parentMeetingId || candidates.length === 0) return;
    onChange({
      ...value,
      carryForwardItems: candidates.map((c) => ({
        agendaItemId: c.id,
        documentId: c.documentId,
      })),
    });
  };

  const clearAll = () => onChange({ ...value, carryForwardItems: [] });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Previous Meeting (optional)
          </label>
          <select
            value={value.parentMeetingId || ''}
            onChange={(e) => onChange({ ...value, parentMeetingId: e.target.value || undefined })}
            disabled={disabled || loadingPrev}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="">— None —</option>
            {previousMeetings.map((m) => (
              <option key={m.id} value={m.id}>
                #{m.sequenceNumber} · {m.title}
                {m.meetingDate ? ` · ${new Date(m.meetingDate).toLocaleDateString()}` : ''}
              </option>
            ))}
          </select>
          {loadingPrev && <p className="mt-1 text-xs text-slate-500">Loading previous meetings…</p>}
          {!loadingPrev && !validProjectId && (
            <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
              Select a project above to see previous meetings in that project.
            </p>
          )}
          {!loadingPrev && validProjectId && !documentTypeId && (
            <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
              Meeting type is still loading…
            </p>
          )}
          {!loadingPrev && validProjectId && documentTypeId && previousMeetings.length === 0 && !prevLoadError && (
            <p className="mt-1 text-xs text-slate-500">No earlier meetings in this project yet.</p>
          )}
          {prevLoadError && <p className="mt-1 text-xs text-red-600">{prevLoadError}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Continuation Type</label>
          <select
            value={value.continuationType || ''}
            onChange={(e) => onChange({ ...value, continuationType: e.target.value || undefined })}
            disabled={disabled || !value.parentMeetingId}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          >
            {CONTINUATION_TYPES.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {value.parentMeetingId && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-700 dark:bg-slate-800/40">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Open items from this meeting series
                {parentSummary?.title ? ` (via “${parentSummary.title}”)` : ''}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {loadingCandidates
                  ? 'Loading open loops…'
                  : `${candidates.length} open loop${candidates.length === 1 ? '' : 's'} (actions + undiscussed topics)`}
                {selectedIds.size > 0 ? ` · ${selectedIds.size} selected` : ''}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={importAll}
                disabled={candidates.length === 0 || loadingCandidates}
                className="rounded-md border border-indigo-300 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-indigo-700 dark:bg-slate-800 dark:text-indigo-300"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={clearAll}
                disabled={selectedIds.size === 0}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                Clear
              </button>
            </div>
          </div>
          {candidates.length === 0 && !loadingCandidates ? (
            <p className="text-xs italic text-slate-500 dark:text-slate-400">No open action items to carry forward.</p>
          ) : (
            <ul className="max-h-64 space-y-1 overflow-auto pr-1">
              {candidates.map((c) => (
                <li
                  key={c.id}
                  className="flex items-start gap-2 rounded-md border border-transparent px-2 py-1.5 hover:border-slate-200 hover:bg-white dark:hover:border-slate-700 dark:hover:bg-slate-800"
                >
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    checked={selectedIds.has(c.id)}
                    onChange={() => toggleCandidate(c)}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm text-slate-900 dark:text-slate-100">
                      {c.sourceDocument && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                          M{c.sourceDocument.sequenceNumber}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          c.candidateType === 'topic'
                            ? 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200'
                            : 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-200'
                        }`}
                      >
                        {c.candidateType === 'topic' ? 'Topic' : 'Action'}
                      </span>
                      {c.displayNumber && (
                        <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          {c.displayNumber}
                        </span>
                      )}
                      <span className="font-medium">{c.title}</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
                      {c.assignedTo?.name && <span>👤 {c.assignedTo.name}</span>}
                      {c.reportTo?.name && <span>✅ {c.reportTo.name}</span>}
                      {c.dueDate && <span>📅 {new Date(c.dueDate).toLocaleDateString()}</span>}
                      {c.priority && <span>🔥 {c.priority}</span>}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
