import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { requisitionPriorityLabel, timelineStatus } from './requisitionPriority';
import ListSortControl from '../../components/lists/ListSortControl';
import { useListSort } from '../../hooks/useListSort';
import { sortByTime, timeOf } from '../../utils/listSort';

type Requisition = {
  id: string;
  requisitionCode: string;
  jobTitle: string;
  status: string;
  priority: string;
  targetJoiningDate?: string | null;
  department?: { name: string };
  assignedHrUser?: { name: string };
  _count?: { applications: number };
};

type InterviewRow = {
  id: string;
  scheduledAt: string;
  status: string;
  bucket: 'scheduled' | 'rescheduled' | 'under_process' | 'done' | 'cancelled';
  mode?: string;
  stageName: string;
  candidateName: string;
  requisitionId: string;
  requisitionCode: string;
  jobTitle: string;
};

type Overview = {
  interviews: {
    total: number;
    scheduled: number;
    rescheduled: number;
    underProcess: number;
    done: number;
    cancelled: number;
  };
  candidates: {
    listed: number;
    underReview: number;
    shortlisted: number;
    onHold: number;
    notSuitable: number;
    inInterview: number;
    selected: number;
  };
  rows: InterviewRow[];
};

const emptyOverview: Overview = {
  interviews: { total: 0, scheduled: 0, rescheduled: 0, underProcess: 0, done: 0, cancelled: 0 },
  candidates: { listed: 0, underReview: 0, shortlisted: 0, onHold: 0, notSuitable: 0, inInterview: 0, selected: 0 },
  rows: [],
};

const INTERVIEW_TABS = [
  { id: 'all', label: 'All' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'under_process', label: 'Under process' },
  { id: 'done', label: 'Done' },
  { id: 'rescheduled', label: 'Rescheduled' },
  { id: 'cancelled', label: 'Cancelled' },
] as const;

function statusLabel(status?: string) {
  return (status || '').replace(/_/g, ' ');
}

function StatCard({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export default function RecruitmentHome() {
  const { user } = useAuth();
  const [meta, setMeta] = useState<any>(null);
  const [rows, setRows] = useState<Requisition[]>([]);
  const [overview, setOverview] = useState<Overview>(emptyOverview);
  const [error, setError] = useState('');
  const [homeTab, setHomeTab] = useState<'interviews' | 'requisitions'>('interviews');
  const [interviewTab, setInterviewTab] = useState<(typeof INTERVIEW_TABS)[number]['id']>('all');
  const { order: recruitmentOrder } = useListSort('recruitment');

  useEffect(() => {
    Promise.all([api.get('/recruitment/meta'), api.get('/recruitment/requisitions'), api.get('/recruitment/overview')])
      .then(([m, r, o]) => {
        setMeta(m.data);
        setRows(r.data || []);
        setOverview(o.data || emptyOverview);
      })
      .catch((e) => setError(e?.response?.data?.error || 'Failed to load recruitment'));
  }, []);

  const interviewRows = useMemo(() => {
    const list = overview.rows || [];
    const filtered =
      interviewTab === 'all'
        ? list
        : interviewTab === 'rescheduled'
          ? list.filter((row) => row.status === 'rescheduled' && row.bucket !== 'done' && row.bucket !== 'cancelled')
          : list.filter((row) => row.bucket === interviewTab);
    return sortByTime(filtered, recruitmentOrder, (row) => timeOf(row.scheduledAt));
  }, [overview.rows, interviewTab, recruitmentOrder]);

  const sortedRequisitions = useMemo(
    () => sortByTime(rows, recruitmentOrder, (row) => timeOf(row.targetJoiningDate)),
    [rows, recruitmentOrder],
  );

  return (
    <div className="h-full overflow-auto bg-slate-50 p-4 dark:bg-slate-900 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Recruitment</h1>
            <p className="text-sm text-slate-500">Interview progress, candidate pipeline, and requisitions.</p>
          </div>
          <div className="flex gap-2">
            <Link to="/recruitment/candidates" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              Candidates
            </Link>
            <Link to="/recruitment/consultancies" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              Consultancies
            </Link>
            {meta?.isHr && (
              <Link to="/recruitment/offer-template" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                Offer template
              </Link>
            )}
            {meta?.isHr && (
              <Link to="/recruitment/evaluation-templates" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                Evaluation templates
              </Link>
            )}
            {meta?.canSubmit && (
              <Link to="/recruitment/requisitions/new" className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white">
                New requisition
              </Link>
            )}
          </div>
        </div>
        {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
        {!meta?.hrUsers?.length && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Create an HR department and add users to it so requisitions can be assigned.
          </div>
        )}
        {!!meta?.hrUsers?.length && !(meta.departments || []).some((d: any) => /\bhr\b|human resource/i.test(d.name)) && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            No HR department found yet. Admins are listed as HR recipients until you create one.
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={`rounded-lg px-4 py-2 text-sm font-medium ${homeTab === 'interviews' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}
            onClick={() => setHomeTab('interviews')}
          >
            Interviews
          </button>
          <button
            type="button"
            className={`rounded-lg px-4 py-2 text-sm font-medium ${homeTab === 'requisitions' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}
            onClick={() => setHomeTab('requisitions')}
          >
            Requisitions
          </button>
          <ListSortControl tabId="recruitment" />
        </div>

        {homeTab === 'interviews' && (
          <div className="space-y-4">
            <section className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">Interview dashboard</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <StatCard label="Scheduled" value={overview.interviews.scheduled} hint="Upcoming interviews" />
                <StatCard label="Under process" value={overview.interviews.underProcess} hint="Started or awaiting close" />
                <StatCard label="Done" value={overview.interviews.done} hint="Completed interviews" />
                <StatCard label="Rescheduled" value={overview.interviews.rescheduled} hint="Moved to a new slot" />
                <StatCard label="Cancelled" value={overview.interviews.cancelled} />
              </div>
            </section>

            <section className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">Candidate pipeline</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Listed" value={overview.candidates.listed} hint="Candidates added to requisitions" />
                <StatCard label="Under review" value={overview.candidates.underReview} />
                <StatCard label="Shortlisted" value={overview.candidates.shortlisted} />
                <StatCard label="On hold" value={overview.candidates.onHold} />
                <StatCard label="Not suitable" value={overview.candidates.notSuitable} />
                <StatCard label="In interview" value={overview.candidates.inInterview} />
                <StatCard label="Selected / offer" value={overview.candidates.selected} />
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
              <div className="flex flex-wrap gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-700">
                {INTERVIEW_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`rounded-full px-3 py-1 text-xs font-medium ${interviewTab === tab.id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-900 dark:text-slate-300'}`}
                    onClick={() => setInterviewTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <ul>
                {interviewRows.map((iv) => (
                  <li key={iv.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 last:border-b-0 dark:border-slate-700">
                    <div>
                      <Link to={`/recruitment/requisitions/${iv.requisitionId}`} className="font-medium text-slate-900 dark:text-slate-100">
                        {iv.candidateName} · {iv.stageName}
                      </Link>
                      <p className="text-xs text-slate-500">{iv.requisitionCode} · {iv.jobTitle}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-slate-700 dark:text-slate-200">{new Date(iv.scheduledAt).toLocaleString()}</p>
                      <p className="text-xs capitalize text-slate-500">{statusLabel(iv.bucket)} · {statusLabel(iv.status)}</p>
                    </div>
                  </li>
                ))}
                {interviewRows.length === 0 && (
                  <li className="px-4 py-6 text-sm text-slate-500">No interviews in this tab yet.</li>
                )}
              </ul>
            </section>
          </div>
        )}

        {homeTab === 'requisitions' && (
          <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <div className="border-b border-slate-200 px-4 py-3 text-sm font-semibold dark:border-slate-700">Requisitions</div>
            <ul>
              {sortedRequisitions.map((row) => (
                <li key={row.id} className="border-b border-slate-100 last:border-b-0 dark:border-slate-700">
                  <Link
                    to={`/recruitment/requisitions/${row.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-700/40"
                  >
                    <div>
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {row.requisitionCode} · {row.jobTitle}
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.department?.name} · HR {row.assignedHrUser?.name} · {row._count?.applications || 0} candidates
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        {requisitionPriorityLabel(row.priority)}
                        {row.targetJoiningDate ? ` · ${timelineStatus(row.targetJoiningDate)}` : ''}
                      </div>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs capitalize text-slate-600">{statusLabel(row.status)}</span>
                  </Link>
                </li>
              ))}
              {sortedRequisitions.length === 0 && <li className="px-4 py-6 text-sm text-slate-500">No requisitions yet.</li>}
            </ul>
          </section>
        )}
        <p className="text-xs text-slate-400">Signed in as {user?.name}</p>
      </div>
    </div>
  );
}
