import { useEffect, useState } from 'react';
import api from '../../services/api';

interface UserRef {
  id: string;
  name: string;
  email?: string | null;
}

interface ExecutiveSummary {
  headline: string;
  bullets: string[];
  generatedBy: 'rules' | 'ai';
}

interface ExtractedDecision {
  agendaItemId: string;
  displayNumber?: string | null;
  topic: string;
  decision: string;
  decisionMaker?: UserRef | null;
}

interface ResponsibilityRow {
  ownerId: string | null;
  owner: UserRef | null;
  approver: UserRef | null;
  itemCount: number;
  earliestDue?: string | null;
  overdueCount: number;
  items: Array<{
    agendaItemId: string;
    displayNumber?: string | null;
    title: string;
    dueDate?: string | null;
    priority?: string | null;
    taskId?: string | null;
    taskStatus?: string | null;
  }>;
}

type RiskSeverity = 'low' | 'medium' | 'high';

interface DetectedRisk {
  agendaItemId?: string;
  severity: RiskSeverity;
  type: string;
  title: string;
  detail: string;
}

interface CarryForwardSuggestion {
  agendaItemId: string;
  displayNumber?: string | null;
  title: string;
  reason: 'still_open' | 'overdue' | 'in_progress';
  assignedTo?: UserRef | null;
  dueDate?: string | null;
}

interface IntelligenceResponse {
  documentId: string;
  generatedAt: string;
  provider: 'rules' | 'ai';
  executiveSummary: ExecutiveSummary;
  decisions: ExtractedDecision[];
  responsibilityMatrix: ResponsibilityRow[];
  risks: DetectedRisk[];
  carryForward: CarryForwardSuggestion[];
}

interface Props {
  documentId: string;
  defaultCollapsed?: boolean;
  /** Carry-forward suggestions are prep for the NEXT meeting — only meaningful once finalized. */
  showCarryForwardSuggestions?: boolean;
  /** Called when the user clicks an item that has an agendaItemId (e.g., to scroll). */
  onJumpToAgendaItem?: (agendaItemId: string) => void;
}

const fmtDate = (d?: string | null) => {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return d;
  }
};

const sevColor: Record<RiskSeverity, string> = {
  high: 'bg-rose-100 text-rose-800 border-rose-200',
  medium: 'bg-amber-100 text-amber-800 border-amber-200',
  low: 'bg-slate-100 text-slate-700 border-slate-200',
};

const reasonLabel: Record<CarryForwardSuggestion['reason'], string> = {
  overdue: 'Overdue',
  in_progress: 'In progress',
  still_open: 'Still open',
};

const reasonColor: Record<CarryForwardSuggestion['reason'], string> = {
  overdue: 'bg-rose-100 text-rose-800',
  in_progress: 'bg-blue-100 text-blue-800',
  still_open: 'bg-slate-100 text-slate-700',
};

const Card = ({
  title,
  subtitle,
  count,
  children,
  accent = 'slate',
}: {
  title: string;
  subtitle?: string;
  count?: number;
  children: React.ReactNode;
  accent?: 'slate' | 'indigo' | 'amber' | 'rose' | 'emerald';
}) => {
  const accentMap: Record<string, string> = {
    slate: 'border-slate-200',
    indigo: 'border-indigo-200',
    amber: 'border-amber-200',
    rose: 'border-rose-200',
    emerald: 'border-emerald-200',
  };
  return (
    <div className={`bg-white border ${accentMap[accent]} rounded-lg overflow-hidden`}>
      <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
          {subtitle && <p className="text-[11px] text-slate-500">{subtitle}</p>}
        </div>
        {typeof count === 'number' && (
          <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
            {count}
          </span>
        )}
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
};

export default function MeetingIntelligencePanel({
  documentId,
  defaultCollapsed = false,
  showCarryForwardSuggestions = true,
  onJumpToAgendaItem,
}: Props) {
  const [data, setData] = useState<IntelligenceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/documents/${documentId}/intelligence`);
      setData(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to generate meeting intelligence');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  if (loading && !data) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-4 mb-4">
        <div className="text-sm text-slate-500">Generating meeting intelligence…</div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded p-4 mb-4 text-sm text-rose-700">
        {error}
      </div>
    );
  }
  if (!data) return null;

  const providerBadge =
    data.provider === 'ai' ? (
      <span className="text-[10px] uppercase tracking-wide bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded">
        AI
      </span>
    ) : (
      <span className="text-[10px] uppercase tracking-wide bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
        Rule-based
      </span>
    );

  return (
    <div className="bg-gradient-to-br from-violet-50 via-white to-white border border-violet-200 rounded-lg mb-4 overflow-hidden">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-violet-50/60"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-violet-600 text-white flex items-center justify-center text-sm font-semibold">
            AI
          </div>
          <div className="text-left">
            <div className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              Meeting Intelligence {providerBadge}
            </div>
            <div className="text-xs text-slate-600">{data.executiveSummary.headline}</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              load();
            }}
            className="text-xs text-violet-700 hover:underline"
          >
            Refresh
          </button>
          <span className="text-slate-500 text-sm">{collapsed ? 'Show' : 'Hide'}</span>
        </div>
      </button>

      {!collapsed && (
        <div className="border-t border-violet-100 p-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* === EXECUTIVE SUMMARY === */}
          <div className="lg:col-span-2">
            <Card title="Executive Summary" subtitle="Auto-generated brief" accent="indigo">
              <ul className="space-y-1.5 text-sm text-slate-800">
                {data.executiveSummary.bullets.map((b, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-violet-500 mt-1">•</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          {/* === DECISIONS === */}
          <Card title="Decisions" subtitle="Extracted from agenda" count={data.decisions.length} accent="emerald">
            {data.decisions.length === 0 ? (
              <div className="text-sm text-slate-500">No decisions recorded.</div>
            ) : (
              <ul className="space-y-2 max-h-64 overflow-y-auto">
                {data.decisions.map((d) => (
                  <li
                    key={d.agendaItemId}
                    className={`p-2 rounded border border-slate-200 ${
                      onJumpToAgendaItem ? 'hover:border-emerald-300 cursor-pointer' : ''
                    }`}
                    onClick={() => onJumpToAgendaItem?.(d.agendaItemId)}
                  >
                    <div className="flex items-center gap-2">
                      {d.displayNumber && (
                        <span className="text-[11px] font-mono text-slate-500">{d.displayNumber}</span>
                      )}
                      <span className="text-sm font-medium text-slate-900">{d.topic}</span>
                    </div>
                    <p className="text-sm text-slate-700 mt-0.5">{d.decision}</p>
                    {d.decisionMaker && (
                      <p className="text-xs text-slate-500 mt-1">By {d.decisionMaker.name}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* === RISKS === */}
          <Card title="Risks & Gaps" subtitle="Detected automatically" count={data.risks.length} accent="rose">
            {data.risks.length === 0 ? (
              <div className="text-sm text-emerald-700">No risks detected. Good to go.</div>
            ) : (
              <ul className="space-y-2 max-h-64 overflow-y-auto">
                {data.risks.map((r, i) => (
                  <li
                    key={i}
                    className={`p-2 rounded border ${sevColor[r.severity]} ${
                      r.agendaItemId && onJumpToAgendaItem ? 'cursor-pointer' : ''
                    }`}
                    onClick={() => r.agendaItemId && onJumpToAgendaItem?.(r.agendaItemId)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-medium">{r.title}</div>
                      <span className="text-[10px] uppercase tracking-wide font-semibold">
                        {r.severity}
                      </span>
                    </div>
                    <p className="text-xs mt-0.5 opacity-80">{r.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* === RESPONSIBILITY MATRIX === */}
          <div className="lg:col-span-2">
            <Card
              title="Responsibility Matrix"
              subtitle="Who owns what · approver = Report To person"
              count={data.responsibilityMatrix.length}
              accent="slate"
            >
              {data.responsibilityMatrix.length === 0 ? (
                <div className="text-sm text-slate-500">No action items in this meeting yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-1.5 pr-3 font-medium">Owner</th>
                        <th className="py-1.5 pr-3 font-medium">Approver</th>
                        <th className="py-1.5 pr-3 font-medium">Items</th>
                        <th className="py-1.5 pr-3 font-medium">Earliest due</th>
                        <th className="py-1.5 pr-3 font-medium">Overdue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.responsibilityMatrix.map((row) => (
                        <tr
                          key={row.ownerId || '__unassigned__'}
                          className={row.ownerId === null ? 'bg-rose-50' : ''}
                        >
                          <td className="py-2 pr-3">
                            {row.owner ? (
                              <div>
                                <div className="font-medium text-slate-900">{row.owner.name}</div>
                                {row.owner.email && (
                                  <div className="text-[11px] text-slate-500">{row.owner.email}</div>
                                )}
                              </div>
                            ) : (
                              <span className="text-rose-700 font-medium">Unassigned</span>
                            )}
                          </td>
                          <td className="py-2 pr-3 text-slate-700">
                            {row.approver ? row.approver.name : <span className="text-rose-600">No approver</span>}
                          </td>
                          <td className="py-2 pr-3 text-slate-700">{row.itemCount}</td>
                          <td className="py-2 pr-3 text-slate-700 whitespace-nowrap">{fmtDate(row.earliestDue)}</td>
                          <td className="py-2 pr-3">
                            {row.overdueCount > 0 ? (
                              <span className="text-rose-700 font-medium">{row.overdueCount}</span>
                            ) : (
                              <span className="text-slate-400">0</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          {/* === CARRY-FORWARD === */}
          {showCarryForwardSuggestions && (
          <div className="lg:col-span-2">
            <Card
              title="Carry-Forward Suggestions"
              subtitle="Open items to review in the next meeting"
              count={data.carryForward.length}
              accent="amber"
            >
              {data.carryForward.length === 0 ? (
                <div className="text-sm text-emerald-700">All action items completed. Nothing to carry forward.</div>
              ) : (
                <ul className="space-y-1.5 max-h-72 overflow-y-auto">
                  {data.carryForward.map((c) => (
                    <li
                      key={c.agendaItemId}
                      className={`flex items-center justify-between gap-2 p-2 rounded border border-slate-200 ${
                        onJumpToAgendaItem ? 'hover:border-amber-300 cursor-pointer' : ''
                      }`}
                      onClick={() => onJumpToAgendaItem?.(c.agendaItemId)}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {c.displayNumber && (
                            <span className="text-[11px] font-mono text-slate-500 mr-1">{c.displayNumber}</span>
                          )}
                          {c.title}
                        </div>
                        <div className="text-xs text-slate-500">
                          {c.assignedTo?.name || 'Unassigned'} · Due {fmtDate(c.dueDate)}
                        </div>
                      </div>
                      <span className={`text-[11px] uppercase font-semibold px-2 py-0.5 rounded ${reasonColor[c.reason]}`}>
                        {reasonLabel[c.reason]}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
          )}
        </div>
      )}
    </div>
  );
}
