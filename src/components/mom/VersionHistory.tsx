import { useEffect, useState } from 'react';
import api from '../../services/api';

interface UserRef {
  id: string;
  name: string;
  email?: string;
}

interface VersionRow {
  id: string;
  version: number;
  createdAt: string;
  createdBy?: UserRef | null;
}

interface VersionDetail {
  id: string;
  version: number;
  createdAt: string;
  content: any;
}

interface Props {
  documentId: string;
  /** Hide the section if there are no versions yet (e.g., never submitted). */
  autoHideWhenEmpty?: boolean;
}

const fmtDateTime = (d?: string | null) => {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return d;
  }
};

const reasonLabel: Record<string, string> = {
  submission: 'Submitted for approval',
  resubmission: 'Resubmitted after changes',
  manual: 'Manual snapshot',
};

/**
 * Human-readable comparison between two snapshots (Phase 6).
 * Returns plain sentences instead of raw JSON.
 */
function computeSnapshotDiff(prev: any, curr: any): string[] {
  const changes: string[] = [];
  const prevDoc = prev?.document || {};
  const currDoc = curr?.document || {};

  if (prevDoc.title !== currDoc.title) {
    changes.push(`Title changed from “${prevDoc.title || '—'}” to “${currDoc.title || '—'}”.`);
  }
  if ((prevDoc.summary || '') !== (currDoc.summary || '')) {
    changes.push(prevDoc.summary ? 'Executive summary was edited.' : 'Executive summary was added.');
  }
  if ((prevDoc.conclusion || '') !== (currDoc.conclusion || '')) {
    changes.push(prevDoc.conclusion ? 'Conclusion was edited.' : 'Conclusion was added.');
  }
  if (String(prevDoc.meetingDate || '') !== String(currDoc.meetingDate || '')) {
    changes.push('Meeting date changed.');
  }

  const prevItems: any[] = prev?.agendaItems || [];
  const currItems: any[] = curr?.agendaItems || [];
  const prevById = new Map(prevItems.map((a) => [a.id, a]));
  const currById = new Map(currItems.map((a) => [a.id, a]));

  const added = currItems.filter((a) => !prevById.has(a.id));
  const removed = prevItems.filter((a) => !currById.has(a.id));
  for (const item of added) {
    changes.push(
      `${item.category === 'action_item' ? 'Action' : 'Topic'} added: “${item.title}”.`,
    );
  }
  for (const item of removed) {
    changes.push(
      `${item.category === 'action_item' ? 'Action' : 'Topic'} removed: “${item.title}”.`,
    );
  }
  for (const item of currItems) {
    const before = prevById.get(item.id);
    if (!before) continue;
    if (before.title !== item.title) {
      changes.push(`“${before.title}” was renamed to “${item.title}”.`);
    }
    if (item.category === 'action_item') {
      if ((before.assignedToId || null) !== (item.assignedToId || null)) {
        changes.push(`Assignee changed on “${item.title}”.`);
      }
      if (String(before.dueDate || '') !== String(item.dueDate || '')) {
        changes.push(`Due date changed on “${item.title}”.`);
      }
      if ((before.status || '') !== (item.status || '')) {
        changes.push(`“${item.title}” moved from ${before.status || '—'} to ${item.status || '—'}.`);
      }
    }
  }

  const participantKey = (p: any) => p.userId || p.externalEmail || p.id;
  const prevParts = new Map((prev?.participants || []).map((p: any) => [participantKey(p), p]));
  const currParts = new Map((curr?.participants || []).map((p: any) => [participantKey(p), p]));
  for (const [key, p] of currParts) {
    if (!prevParts.has(key)) {
      const name = (p as any).user?.name || (p as any).externalName || (p as any).externalEmail || 'A participant';
      changes.push(`${name} was added as ${String((p as any).role || 'participant').replace(/_/g, ' ')}.`);
    }
  }
  for (const [key, p] of prevParts) {
    if (!currParts.has(key)) {
      const name = (p as any).user?.name || (p as any).externalName || (p as any).externalEmail || 'A participant';
      changes.push(`${name} was removed from participants.`);
    }
  }

  return changes;
}

export default function VersionHistory({ documentId, autoHideWhenEmpty = true }: Props) {
  const [versions, setVersions] = useState<VersionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openVersionId, setOpenVersionId] = useState<string | null>(null);
  const [detail, setDetail] = useState<VersionDetail | null>(null);
  const [prevContent, setPrevContent] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.get(`/documents/${documentId}/versions`);
        if (!cancelled) setVersions(res.data?.versions || []);
      } catch (err: any) {
        if (!cancelled) setError(err?.response?.data?.error || 'Failed to load version history');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  const openDetail = async (versionId: string) => {
    if (openVersionId === versionId) {
      setOpenVersionId(null);
      setDetail(null);
      setPrevContent(null);
      return;
    }
    setOpenVersionId(versionId);
    setDetail(null);
    setPrevContent(null);
    setDetailLoading(true);
    try {
      const res = await api.get(`/documents/${documentId}/versions/${versionId}`);
      setDetail(res.data);
      // Fetch the previous snapshot (if any) to render a readable comparison.
      const current = versions.find((v) => v.id === versionId);
      const previous = current
        ? versions
            .filter((v) => v.version < current.version)
            .sort((a, b) => b.version - a.version)[0]
        : undefined;
      if (previous) {
        try {
          const prevRes = await api.get(`/documents/${documentId}/versions/${previous.id}`);
          setPrevContent(prevRes.data?.content ?? null);
        } catch {
          setPrevContent(null);
        }
      }
    } catch (err: any) {
      setDetail({
        id: versionId,
        version: 0,
        createdAt: '',
        content: { error: err?.response?.data?.error || 'Failed to load version' },
      });
    } finally {
      setDetailLoading(false);
    }
  };

  if (loading) {
    return <div className="text-sm text-slate-500 p-4">Loading version history…</div>;
  }
  if (error) {
    return <div className="text-sm text-rose-600 p-4">{error}</div>;
  }
  if (autoHideWhenEmpty && versions.length === 0) {
    return null;
  }

  return (
    <div className="bg-white border border-slate-200 rounded-lg">
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Version History</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Snapshots are taken automatically each time the MOM is submitted or resubmitted.
          </p>
        </div>
        <span className="text-xs text-slate-500">{versions.length} version{versions.length === 1 ? '' : 's'}</span>
      </div>

      {versions.length === 0 ? (
        <div className="p-6 text-center text-sm text-slate-500">
          No snapshots yet. The first version will be created when you submit this MOM for approval.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {versions.map((v) => {
            const isOpen = openVersionId === v.id;
            const reason = detail && isOpen ? detail.content?.snapshotReason : undefined;
            return (
              <li key={v.id}>
                <button
                  type="button"
                  onClick={() => openDetail(v.id)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-semibold">
                      v{v.version}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900">
                        Version {v.version}
                      </div>
                      <div className="text-xs text-slate-500">
                        {v.createdBy?.name || 'Unknown'} · {fmtDateTime(v.createdAt)}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs text-slate-500">{isOpen ? 'Hide' : 'View'}</span>
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 -mt-1">
                    {detailLoading ? (
                      <div className="text-xs text-slate-500">Loading snapshot…</div>
                    ) : detail ? (
                      <div className="bg-slate-50 border border-slate-200 rounded p-3 text-xs space-y-2">
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-700">
                          <div>
                            <span className="text-slate-500">Reason: </span>
                            {reasonLabel[reason || ''] || reason || 'Snapshot'}
                          </div>
                          <div>
                            <span className="text-slate-500">Status at snapshot: </span>
                            {detail.content?.document?.status || '—'}
                          </div>
                          <div>
                            <span className="text-slate-500">Action items: </span>
                            {(detail.content?.agendaItems || []).filter(
                              (a: any) => a.category === 'action_item'
                            ).length}
                          </div>
                          <div>
                            <span className="text-slate-500">Participants: </span>
                            {(detail.content?.participants || []).length}
                          </div>
                        </div>
                        {/* Phase 6: readable comparison replaces raw JSON as the default view */}
                        <div className="mt-2 border-t border-slate-200 pt-2">
                          <p className="mb-1 font-medium text-slate-700">
                            {prevContent ? 'What changed since the previous version' : 'First snapshot'}
                          </p>
                          {prevContent ? (
                            (() => {
                              const diff = computeSnapshotDiff(prevContent, detail.content);
                              return diff.length === 0 ? (
                                <p className="text-slate-500">
                                  No content changes — resubmitted without edits.
                                </p>
                              ) : (
                                <ul className="list-disc space-y-0.5 pl-4 text-slate-700">
                                  {diff.map((change, i) => (
                                    <li key={i}>{change}</li>
                                  ))}
                                </ul>
                              );
                            })()
                          ) : (
                            <p className="text-slate-500">
                              This is the baseline record captured at first submission.
                            </p>
                          )}
                        </div>
                        <details className="mt-2">
                          <summary className="cursor-pointer text-slate-600 hover:text-slate-900">
                            View raw snapshot JSON
                          </summary>
                          <pre className="mt-2 max-h-80 overflow-auto bg-white border border-slate-200 rounded p-2 text-[11px] font-mono text-slate-700">
                            {JSON.stringify(detail.content, null, 2)}
                          </pre>
                        </details>
                      </div>
                    ) : null}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
