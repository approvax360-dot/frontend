import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { detailPage } from '../../components/detail/styles';
import DateCalendarPicker from './DateCalendarPicker';
import InterviewDateTimePicker from './InterviewDateTimePicker';
import ResumeViewer, { resumeHref } from './ResumeViewer';
import CandidateEvaluationForm, { emptyEvalForm, type EvalFormState } from './CandidateEvaluationForm';
import {
  TEMPLATE_1,
  averageRoundScore,
  candidateGrandTotal,
  hireRecommendation,
  parseScores,
  resolveRound,
  type EvaluationTemplate,
} from './evaluationTemplate';
import { requisitionPriorityHint, requisitionPriorityLabel, timelineStatus } from './requisitionPriority';

type StepId = 'request' | 'review' | 'candidates' | 'shortlist' | 'interviews' | 'offer';
type UserOption = {
  id: string;
  name: string;
  email?: string;
  role?: string;
  departmentId?: string | null;
  departmentName?: string;
};

const STEPS: { id: StepId; label: string; hint: string }[] = [
  { id: 'request', label: 'Request', hint: 'Requisition details' },
  { id: 'review', label: 'HR review', hint: 'Approve the request' },
  { id: 'candidates', label: 'Resumes', hint: 'HR uploads CVs' },
  { id: 'shortlist', label: 'Shortlist', hint: 'Requester review' },
  { id: 'interviews', label: 'Interviews', hint: 'Schedule and feedback' },
  { id: 'offer', label: 'Offer', hint: 'Selection and joining' },
];

const emptyCandidate = {
  name: '', email: '', phone: '', sourceType: 'direct', consultancyId: '', resumeUrl: '',
  totalExperience: '', currentCompany: '', currentCtc: '', expectedCtc: '', noticePeriod: '',
  location: '', notes: '',
};

function statusLabel(status?: string) {
  return (status || '').replace(/_/g, ' ');
}

function recruitmentOpen(status?: string) {
  return ['approved', 'recruitment_in_progress', 'partially_fulfilled'].includes(status || '');
}

function canSchedule(status?: string) {
  return ['shortlisted', 'interview_scheduled', 'in_progress'].includes(status || '');
}

function liveInterviews(app: any) {
  return (app?.interviews || []).filter((iv: any) => iv.status !== 'cancelled');
}

function remainingStagesFor(app: any, stages: any[]) {
  const used = new Set(liveInterviews(app).map((iv: any) => iv.stageId || iv.stage?.id).filter(Boolean));
  return (stages || []).filter((stage) => stage.id && !used.has(stage.id));
}

function occupyingOfferSlot(status?: string) {
  return ['selected', 'offer_released', 'offer_accepted', 'joined'].includes(status || '');
}

function offerEligible(status?: string) {
  return ['selected', 'offer_released', 'offer_accepted', 'offer_declined', 'joined', 'did_not_join'].includes(status || '');
}

function interviewFinished(app: any) {
  const interviews = app?.interviews || [];
  if (!interviews.length) return false;
  return interviews.some((iv: any) => iv.status === 'completed' || (iv.evaluations || []).length > 0);
}

function formatJoiningLabel(value?: string) {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function renderOfferTemplate(template: string, values: Record<string, string | number | null | undefined>) {
  return String(template || '').replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === 0) return '0';
    return value == null || String(value).trim() === '' ? '—' : String(value);
  });
}

const MAX_RESCHEDULES_PER_ROUND = 2;

const CONFIRMATION_BADGE: Record<string, { label: string; className: string }> = {
  pending: { label: 'Draft · awaiting candidate', className: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' },
  accepted: { label: 'Confirmed by candidate', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300' },
  reschedule_requested: { label: 'Reschedule requested', className: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300' },
  declined: { label: 'Declined by candidate', className: 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300' },
};
function PanelPicker({
  users,
  value,
  onChange,
  emptyLabel = 'No panel selected yet',
}: {
  users: UserOption[];
  value: string[];
  onChange: (ids: string[]) => void;
  emptyLabel?: string;
}) {
  const [query, setQuery] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const departments = useMemo(() => {
    const map = new Map<string, string>();
    users.forEach((u) => {
      if (u.departmentId) map.set(u.departmentId, u.departmentName || 'Department');
    });
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [users]);
  const selected = users.filter((u) => value.includes(u.id));
  const filtered = users.filter((u) => {
    if (departmentId && u.departmentId !== departmentId) return false;
    const hay = `${u.name} ${u.email || ''} ${u.role || ''} ${u.departmentName || ''}`.toLowerCase();
    return hay.includes(query.trim().toLowerCase());
  });
  const toggle = (id: string) => {
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);
  };

  return (
    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
      <p className={detailPage.fieldLabel}>Interview panel</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {selected.map((u) => (
          <button
            key={u.id}
            type="button"
            className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200"
            onClick={() => toggle(u.id)}
          >
            {u.name} ×
          </button>
        ))}
        {selected.length === 0 && <span className="text-xs text-slate-500">{emptyLabel}</span>}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <input className={detailPage.fieldInput} placeholder="Search name, email, or role" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className={detailPage.fieldSelect} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
          <option value="">All departments</option>
          {departments.map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
      </div>
      <ul className="mt-2 max-h-40 space-y-1 overflow-auto">
        {filtered.map((u) => (
          <li key={u.id}>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-900">
              <input type="checkbox" checked={value.includes(u.id)} onChange={() => toggle(u.id)} />
              <span className="min-w-0">
                <span className="block truncate text-slate-800 dark:text-slate-100">{u.name}</span>
                <span className="block truncate text-xs text-slate-500">{u.departmentName || 'Unassigned'} · {u.role || 'user'}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Detail({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <p className={detailPage.fieldLabel}>{label}</p>
      <p className="mt-1 text-sm text-slate-800 dark:text-slate-100">{value === 0 || value ? value : '—'}</p>
    </div>
  );
}

export default function RequisitionWorkspace() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [meta, setMeta] = useState<any>(null);
  const [consultancies, setConsultancies] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [step, setStep] = useState<StepId>('request');
  const [hrRemarks, setHrRemarks] = useState('');
  const [stages, setStages] = useState<any[]>([]);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [roundsOpen, setRoundsOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [reschedule, setReschedule] = useState<any>(null);
  const [confirmReschedule, setConfirmReschedule] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [resumeInputKey, setResumeInputKey] = useState(0);
  const [previewResume, setPreviewResume] = useState<{ url: string; title: string } | null>(null);
  const [candidate, setCandidate] = useState(emptyCandidate);
  const [schedule, setSchedule] = useState({
    applicationId: '', stageId: '', scheduledAt: '', durationMinutes: 60, mode: 'online', location: '', meetingLink: '', interviewerIds: [] as string[],
  });
  const [scheduleScope, setScheduleScope] = useState<'one' | 'bulk'>('one');
  const [roundMode, setRoundMode] = useState<'one' | 'all'>('one');
  const [bulkIds, setBulkIds] = useState<string[]>([]);
  const [slots, setSlots] = useState<Record<string, string>>({});
  const [useSamePanel, setUseSamePanel] = useState(false);
  const [samePanelIds, setSamePanelIds] = useState<string[]>([]);
  const [evalForm, setEvalForm] = useState<EvalFormState>(emptyEvalForm());
  const [closeoutDrafts, setCloseoutDrafts] = useState<Record<string, any>>({});
  const [closeIds, setCloseIds] = useState<string[]>([]);
  const [offer, setOffer] = useState({
    applicationId: '', offeredCtc: '', designation: '', reportingManager: '', joiningDate: '', status: 'draft', notes: '',
    letterUrl: '', letterName: '', attachments: [] as { url: string; name: string }[],
  });

  const users: UserOption[] = meta?.users || [];
  const evaluationTemplate: EvaluationTemplate = data?.evaluationTemplate || TEMPLATE_1;
  const isHr = !!data?.isHr;
  const open = recruitmentOpen(data?.status);
  const applications = data?.applications || [];
  const hasCandidates = applications.length > 0;
  const schedulable = applications.filter((app: any) => canSchedule(app.status));
  const pendingReview = applications.filter((app: any) => ['received', 'under_review', 'on_hold'].includes(app.status));
  const hasInterviews = applications.some((app: any) => (app.interviews || []).length > 0);
  const positions = Math.max(1, Number(data?.positions) || 1);
  const selectedForOffer = applications.filter((app: any) => occupyingOfferSlot(app.status));
  const offerApps = applications.filter((app: any) => offerEligible(app.status) || app.offer);
  const remainingSlots = Math.max(0, positions - selectedForOffer.length);
  const offerReady = offerApps.length > 0;
  const finishedCandidates = applications.filter((app: any) => interviewFinished(app));
  const singleDirectClose = positions === 1 && finishedCandidates.length === 1;
  const assignableCloseIds = singleDirectClose ? [finishedCandidates[0].id] : closeIds;

  const unlocked = useMemo(() => ({
    request: true,
    review: true,
    candidates: open,
    shortlist: open && hasCandidates,
    interviews: open && (schedulable.length > 0 || hasInterviews),
    offer: open && offerReady,
  }), [open, hasCandidates, schedulable.length, hasInterviews, offerReady]);

  const load = async (keepStep = false) => {
    const [req, m, c] = await Promise.all([
      api.get(`/recruitment/requisitions/${id}`),
      api.get('/recruitment/meta'),
      api.get('/recruitment/consultancies'),
    ]);
    setData(req.data);
    setMeta(m.data);
    setConsultancies(c.data || []);
    setHrRemarks(req.data.hrRemarks || '');
    setStages(req.data.stages || []);
    setCloseIds((req.data.applications || []).filter((app: any) => occupyingOfferSlot(app.status)).map((app: any) => app.id));
    setCloseoutDrafts(Object.fromEntries((req.data.applications || []).map((app: any) => [app.id, app.evaluationCloseout || {}])));
    if (!keepStep) {
      if (!recruitmentOpen(req.data.status)) setStep(req.data.status === 'submitted' || req.data.status === 'returned' ? 'review' : 'request');
      else if (!(req.data.applications || []).length) setStep('candidates');
      else if ((req.data.applications || []).some((app: any) => ['received', 'under_review', 'on_hold'].includes(app.status))) setStep('shortlist');
      else if ((req.data.applications || []).some((app: any) => offerEligible(app.status) || app.offer)) setStep('offer');
      else setStep('interviews');
    }
  };

  useEffect(() => {
    load().catch((e) => setError(e?.response?.data?.error || 'Failed to load requisition'));
  }, [id]);

  useEffect(() => {
    if (singleDirectClose) setCloseIds([finishedCandidates[0].id]);
  }, [singleDirectClose, finishedCandidates[0]?.id]);

  const act = async (fn: () => Promise<void>, ok: string, next?: StepId) => {
    setError('');
    try {
      await fn();
      setNotice(ok);
      await load(true);
      if (next) setStep(next);
      return true;
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Action failed');
      return false;
    }
  };

  const goTo = (next: StepId) => {
    if (!unlocked[next]) return;
    setStep(next);
    setNotice('');
  };

  const openSchedule = (applicationId = '', opts?: { bulk?: boolean; allRounds?: boolean }) => {
    const bulk = !!opts?.bulk;
    const ids = bulk ? schedulable.map((app: any) => app.id) : (applicationId ? [applicationId] : schedulable[0] ? [schedulable[0].id] : []);
    const app = applications.find((row: any) => row.id === (applicationId || ids[0]));
    const remaining = remainingStagesFor(app, stages);
    const stage = remaining[0] || stages[0];
    setScheduleScope(bulk ? 'bulk' : 'one');
    setRoundMode(opts?.allRounds ? 'all' : 'one');
    setBulkIds(ids);
    setSlots({});
    setUseSamePanel(false);
    setSamePanelIds(stage?.interviewerIds || []);
    setSchedule({
      applicationId: applicationId || ids[0] || '',
      stageId: stage?.id || '',
      scheduledAt: '',
      durationMinutes: 60,
      mode: 'online',
      location: '',
      meetingLink: '',
      interviewerIds: stage?.interviewerIds || [],
    });
    setStep('interviews');
    setScheduleOpen(true);
    setRoundsOpen(false);
    setNotice('');
  };

  const updateStage = (index: number, patch: Record<string, unknown>) => {
    setStages((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const clearUploadedResume = () => {
    setCandidate(emptyCandidate);
    setResumeInputKey((key) => key + 1);
    setPreviewResume(null);
    setNotice('Uploaded resume and extracted details cleared.');
    setError('');
  };

  const fillOffer = (applicationId: string) => {
    const app = applications.find((row: any) => row.id === applicationId);
    const existing = app?.offer;
    const extras = app?.offerExtras || existing || {};
    const joining = existing?.joiningDate || data?.targetJoiningDate || '';
    const joiningDate = joining ? String(joining).slice(0, 10) : '';
    const offeredCtc = existing?.offeredCtc != null ? String(existing.offeredCtc) : (app?.candidate?.expectedCtc != null ? String(app.candidate.expectedCtc) : '');
    const designation = existing?.designation || data?.jobTitle || '';
    const reportingManager = existing?.reportingManager || '';
    const notes = existing?.notes || '';
    setOffer({
      applicationId,
      offeredCtc,
      designation,
      reportingManager,
      joiningDate,
      status: existing?.status || 'draft',
      notes,
      letterUrl: extras.letterUrl || existing?.letterUrl || '',
      letterName: extras.letterName || existing?.letterName || '',
      attachments: extras.attachments || existing?.attachments || [],
    });
  };

  const offerTemplate = meta?.offerTemplate || { subject: 'Offer letter — {{designation}}', body: '' };
  const offerCandidate = applications.find((row: any) => row.id === offer.applicationId);
  const offerValues = {
    candidateName: offerCandidate?.candidate?.name || '',
    candidateEmail: offerCandidate?.candidate?.email || '',
    designation: offer.designation || data?.jobTitle || '',
    jobTitle: data?.jobTitle || '',
    department: data?.department?.name || '',
    offeredCtc: offer.offeredCtc,
    joiningDate: formatJoiningLabel(offer.joiningDate),
    reportingManager: offer.reportingManager,
    employmentType: data?.employmentType || '',
    workLocation: data?.workLocation || '',
    notes: offer.notes,
  };
  const offerPreviewSubject = renderOfferTemplate(offerTemplate.subject, offerValues);
  const offerPreviewBody = renderOfferTemplate(offerTemplate.body, offerValues);

  useEffect(() => {
    if (step !== 'offer' || !offerApps.length) return;
    if (offer.applicationId && offerApps.some((app: any) => app.id === offer.applicationId)) return;
    fillOffer(offerApps[0].id);
  }, [step, offer.applicationId, offerApps.map((app: any) => app.id).join(',')]);

  const uploadOfferFile = async (file: File) => {
    const form = new FormData();
    form.append('file', file);
    const res = await api.post('/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } });
    return { url: res.data.path as string, name: (res.data.originalName || file.name) as string };
  };

  const toggleCloseCandidate = (applicationId: string) => {
    setCloseIds((current) => {
      if (current.includes(applicationId)) return current.filter((id) => id !== applicationId);
      const alreadyLocked = applications.filter((app: any) => occupyingOfferSlot(app.status)).map((app: any) => app.id);
      const nextNew = [...current, applicationId].filter((id) => !alreadyLocked.includes(id));
      if (alreadyLocked.length + nextNew.length > positions) return current;
      return [...current, applicationId];
    });
  };

  const closeToOffer = () => act(
    () => api.post(`/recruitment/requisitions/${id}/close-to-offer`, { applicationIds: assignableCloseIds }).then(() => undefined),
    `${Math.min(assignableCloseIds.length, positions)} candidate${positions === 1 && assignableCloseIds.length === 1 ? '' : 's'} moved to offer`,
    'offer',
  );

  const selectedStage = stages.find((s) => s.id === schedule.stageId) || stages[0];
  const selectedPanel = schedule.interviewerIds.length ? schedule.interviewerIds : selectedStage?.interviewerIds || [];
  const panelNames = users.filter((u) => selectedPanel.includes(u.id)).map((u) => u.name);
  const scheduleApp = applications.find((app: any) => app.id === schedule.applicationId);
  const remainingForSelected = remainingStagesFor(scheduleApp, stages);
  const oneRoundOptions = remainingForSelected;
  const panelForStage = (stage: any) => {
    if (useSamePanel) return samePanelIds;
    if (scheduleScope === 'one' && roundMode === 'one') return selectedPanel;
    return stage?.interviewerIds || [];
  };
  const buildScheduleItems = () => {
    const items: {
      applicationId: string;
      stageId: string;
      scheduledAt: string;
      interviewerIds: string[];
      durationMinutes: number;
      mode: string;
      location: string;
      meetingLink: string;
    }[] = [];
    const shared = {
      durationMinutes: schedule.durationMinutes,
      mode: schedule.mode,
      location: schedule.location,
      meetingLink: schedule.meetingLink,
    };
    if (scheduleScope === 'one') {
      if (!schedule.applicationId) return items;
      const rounds = roundMode === 'all'
        ? remainingForSelected
        : [oneRoundOptions.find((s) => s.id === schedule.stageId) || oneRoundOptions[0]].filter(Boolean);
      for (const stage of rounds) {
        items.push({
          ...shared,
          applicationId: schedule.applicationId,
          stageId: stage.id,
          scheduledAt: roundMode === 'all' ? (slots[stage.id] || '') : (slots.one || schedule.scheduledAt),
          interviewerIds: panelForStage(stage),
        });
      }
      return items;
    }
    for (const applicationId of bulkIds) {
      const app = applications.find((row: any) => row.id === applicationId);
      const remaining = remainingStagesFor(app, stages);
      const rounds = roundMode === 'all'
        ? remaining
        : remaining.filter((stage) => stage.id === (schedule.stageId || remaining[0]?.id));
      for (const stage of rounds) {
        items.push({
          ...shared,
          applicationId,
          stageId: stage.id,
          scheduledAt: roundMode === 'all' ? (slots[`${applicationId}:${stage.id}`] || '') : (slots[applicationId] || ''),
          interviewerIds: panelForStage(stage),
        });
      }
    }
    return items;
  };
  const scheduleItems = buildScheduleItems();
  const scheduleReady = scheduleItems.length > 0
    && scheduleItems.every((item) => item.scheduledAt && item.interviewerIds.length);

  if (!data) {
    return <div className="p-6 text-sm text-slate-500">{error || 'Loading requisition…'}</div>;
  }

  return (
    <div className={`min-h-full ${detailPage.bgMuted}`}>
      <div className={`${detailPage.container} py-5`}>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link to="/recruitment" className="text-xs font-medium text-indigo-600 hover:text-indigo-500">Recruitment</Link>
            <h1 className={detailPage.title}>{data.requisitionCode} · {data.jobTitle}</h1>
            <p className={detailPage.subtitle}>
              {data.department?.name} · requested by {data.requestedBy?.name} · HR {data.assignedHrUser?.name}
            </p>
          </div>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-medium capitalize text-slate-600 shadow-sm dark:bg-slate-800 dark:text-slate-200">
            {statusLabel(data.status)}
          </span>
        </div>

        <ol className="mb-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {STEPS.map((item, index) => {
            const active = step === item.id;
            const enabled = unlocked[item.id];
            return (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={!enabled}
                  onClick={() => goTo(item.id)}
                  className={`w-full rounded-xl border px-3 py-2 text-left ${
                    active
                      ? 'border-indigo-400 bg-indigo-50 dark:border-indigo-500 dark:bg-indigo-500/10'
                      : enabled
                        ? 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800'
                        : 'cursor-not-allowed border-slate-200 bg-slate-100 opacity-60 dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <span className="block text-[11px] uppercase tracking-wider text-slate-400">Step {index + 1}</span>
                  <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">{item.label}</span>
                  <span className="block text-[11px] text-slate-500">{enabled ? item.hint : 'Locked'}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {error && <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
        {notice && <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div>}

        {step === 'request' && (
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
            <p className={detailPage.sectionLabel}>Request details</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <Detail label="Department" value={data.department?.name} />
              <Detail label="Requested by" value={data.requestedBy?.name} />
              <Detail label="Assigned HR" value={data.assignedHrUser?.name} />
              <Detail label="Positions" value={data.positions} />
              <Detail label="Employment type" value={data.employmentType} />
              <Detail label="Priority" value={requisitionPriorityLabel(data.priority)} />
              <Detail
                label="Fill timeline"
                value={
                  data.targetJoiningDate
                    ? `${timelineStatus(data.targetJoiningDate)}${requisitionPriorityHint(data.priority) ? ` · ${requisitionPriorityHint(data.priority)}` : ''}`
                    : requisitionPriorityHint(data.priority)
                }
              />
              <Detail label="Vacancy type" value={data.vacancyType} />
              <Detail label="Replacement" value={data.replacementEmployee} />
              <Detail label="Work location" value={data.workLocation} />
              <Detail label="Experience" value={data.experienceMin != null ? `${data.experienceMin}${data.experienceMax != null ? `–${data.experienceMax}` : '+'} years` : null} />
              <Detail label="Qualification" value={data.qualification} />
              <Detail label="Salary" value={[data.salaryMin, data.salaryMax].filter((v) => v !== null && v !== undefined && v !== '').join(' – ') || 'To be decided later'} />
              <Detail label="Target joining" value={data.targetJoiningDate ? new Date(data.targetJoiningDate).toLocaleDateString() : null} />
              <Detail label="Required skills" value={data.requiredSkills} />
              <Detail label="JD attachment" value={data.jdAttachmentUrl} />
            </div>
            <div>
              <p className={detailPage.fieldLabel}>Job description</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-100">{data.jobDescription || 'No job description provided.'}</p>
            </div>
            <div>
              <p className={detailPage.fieldLabel}>Justification</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-100">{data.justification || 'No justification provided.'}</p>
            </div>
            <div className="flex justify-end">
              <button type="button" className={detailPage.btnPrimary} onClick={() => goTo('review')}>Continue to HR review</button>
            </div>
          </section>
        )}

        {step === 'review' && (
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
            <p className={detailPage.sectionLabel}>HR review</p>
            {!open && (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Approve this request first. After approval, HR can add candidates and schedule interviews.
              </p>
            )}
            {open && <p className="text-sm text-emerald-700 dark:text-emerald-300">Approved. Add candidates next.</p>}
            {data.status === 'rejected' && <p className="text-sm text-rose-700">This requisition was rejected.</p>}
            {data.status === 'returned' && <p className="text-sm text-amber-700">Returned for correction.</p>}
            {data.hrRemarks && (
              <div>
                <p className={detailPage.fieldLabel}>HR remarks</p>
                <p className="mt-1 text-sm text-slate-800 dark:text-slate-100">{data.hrRemarks}</p>
              </div>
            )}
            {isHr && !open && data.status !== 'rejected' && (
              <div className="space-y-3">
                <label className={detailPage.fieldLabel}>
                  Review remarks
                  <textarea className={`${detailPage.fieldTextarea} mt-1`} rows={3} value={hrRemarks} onChange={(e) => setHrRemarks(e.target.value)} />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={detailPage.btnPrimary} onClick={() => act(() => api.put(`/recruitment/requisitions/${id}/status`, { status: 'approved', hrRemarks }).then(() => undefined), 'Requisition approved. Add candidates next.', 'candidates')}>
                    Approve and start recruitment
                  </button>
                  <button type="button" className={detailPage.btnSecondary} onClick={() => act(() => api.put(`/recruitment/requisitions/${id}/status`, { status: 'returned', hrRemarks }).then(() => undefined), 'Returned for correction')}>
                    Return for correction
                  </button>
                  <button type="button" className="inline-flex items-center justify-center rounded-lg border border-rose-200 px-4 py-2 text-sm font-medium text-rose-600" onClick={() => act(() => api.put(`/recruitment/requisitions/${id}/status`, { status: 'rejected', hrRemarks }).then(() => undefined), 'Requisition rejected')}>
                    Reject
                  </button>
                </div>
              </div>
            )}
            {open && (
              <div className="flex justify-end">
                <button type="button" className={detailPage.btnPrimary} onClick={() => goTo('candidates')}>Continue to candidates</button>
              </div>
            )}
          </section>
        )}

        {step === 'candidates' && (
          <div className="space-y-4">
            {isHr && (
              <form
                className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800"
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  setError('');
                  if (!candidate.resumeUrl) {
                    setError('Upload the resume before sending this candidate for review.');
                    return;
                  }
                  try {
                    await api.post(`/recruitment/requisitions/${id}/candidates`, candidate);
                    setCandidate(emptyCandidate);
                    setResumeInputKey((key) => key + 1);
                    setPreviewResume(null);
                    setNotice('Resume uploaded and sent to the requester for shortlisting.');
                    await load(true);
                    setStep('shortlist');
                  } catch (err: any) {
                    setError(err?.response?.data?.error || 'Failed to add candidate');
                  }
                }}
              >
                <p className={detailPage.sectionLabel}>Upload resume</p>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Upload the resume first. The system scans the document, extracts the candidate details, and fills this form. Review the values before sending it to the requester.
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className={detailPage.fieldLabel}>Name<input className={`${detailPage.fieldInput} mt-1`} value={candidate.name} onChange={(e) => setCandidate({ ...candidate, name: e.target.value })} required /></label>
                  <label className={detailPage.fieldLabel}>Email<input type="email" className={`${detailPage.fieldInput} mt-1`} value={candidate.email} onChange={(e) => setCandidate({ ...candidate, email: e.target.value })} required /></label>
                  <label className={detailPage.fieldLabel}>Phone<input className={`${detailPage.fieldInput} mt-1`} value={candidate.phone} onChange={(e) => setCandidate({ ...candidate, phone: e.target.value })} /></label>
                  <label className={detailPage.fieldLabel}>Total experience<input className={`${detailPage.fieldInput} mt-1`} value={candidate.totalExperience} onChange={(e) => setCandidate({ ...candidate, totalExperience: e.target.value })} /></label>
                  <label className={detailPage.fieldLabel}>Current company<input className={`${detailPage.fieldInput} mt-1`} value={candidate.currentCompany} onChange={(e) => setCandidate({ ...candidate, currentCompany: e.target.value })} /></label>
                  <label className={detailPage.fieldLabel}>Location<input className={`${detailPage.fieldInput} mt-1`} value={candidate.location} onChange={(e) => setCandidate({ ...candidate, location: e.target.value })} /></label>
                  <label className={detailPage.fieldLabel}>Current CTC<input className={`${detailPage.fieldInput} mt-1`} value={candidate.currentCtc} onChange={(e) => setCandidate({ ...candidate, currentCtc: e.target.value })} /></label>
                  <label className={detailPage.fieldLabel}>Expected CTC<input className={`${detailPage.fieldInput} mt-1`} value={candidate.expectedCtc} onChange={(e) => setCandidate({ ...candidate, expectedCtc: e.target.value })} /></label>
                  <label className={detailPage.fieldLabel}>Notice period<input className={`${detailPage.fieldInput} mt-1`} value={candidate.noticePeriod} onChange={(e) => setCandidate({ ...candidate, noticePeriod: e.target.value })} /></label>
                  <label className={detailPage.fieldLabel}>
                    Source
                    <select className={`${detailPage.fieldSelect} mt-1`} value={candidate.sourceType} onChange={(e) => setCandidate({ ...candidate, sourceType: e.target.value })}>
                      <option value="direct">Direct</option>
                      <option value="consultancy">Consultancy</option>
                      <option value="portal">Job portal</option>
                      <option value="referral">Referral</option>
                      <option value="internal">Internal talent pool</option>
                    </select>
                  </label>
                  <label className={detailPage.fieldLabel}>
                    Consultancy
                    <select className={`${detailPage.fieldSelect} mt-1`} value={candidate.consultancyId} onChange={(e) => setCandidate({ ...candidate, consultancyId: e.target.value })}>
                      <option value="">Not applicable</option>
                      {consultancies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </label>
                  <div>
                    <label className={detailPage.fieldLabel}>
                      Resume upload
                      <input
                        key={resumeInputKey}
                        type="file"
                        accept=".pdf,.doc,.docx,image/*"
                        className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700"
                        disabled={scanning}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const form = new FormData();
                          form.append('file', file);
                          setScanning(true);
                          setError('');
                          try {
                            const res = await api.post('/recruitment/resumes/scan', form, { headers: { 'Content-Type': 'multipart/form-data' } });
                            const fields = res.data.fields || {};
                            setCandidate((c) => ({
                              ...c,
                              resumeUrl: res.data.resumeUrl,
                              name: fields.name || c.name,
                              email: fields.email || c.email,
                              phone: fields.phone || c.phone,
                              totalExperience: fields.totalExperience || c.totalExperience,
                              currentCompany: fields.currentCompany || c.currentCompany,
                              location: fields.location || c.location,
                              currentCtc: fields.currentCtc || c.currentCtc,
                              expectedCtc: fields.expectedCtc || c.expectedCtc,
                              noticePeriod: fields.noticePeriod || c.noticePeriod,
                            }));
                            setNotice(
                              res.data.filled
                                ? `Resume scanned${res.data.ocrUsed ? ' with OCR' : ''}. ${res.data.filled} details filled. Review them before sending.`
                                : 'Resume uploaded, but no candidate details could be read. Enter them manually.',
                            );
                            setPreviewResume({
                              url: res.data.resumeUrl,
                              title: fields.name || candidate.name || 'Uploaded resume',
                            });
                          } catch (err: any) {
                            setError(err?.response?.data?.error || 'Resume scan failed');
                          } finally {
                            setScanning(false);
                          }
                        }}
                      />
                    </label>
                    {scanning && <span className="mt-1 block text-xs normal-case tracking-normal text-indigo-600">Scanning resume and extracting details…</span>}
                    {candidate.resumeUrl && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={detailPage.btnSecondary}
                          onClick={() => setPreviewResume({ url: candidate.resumeUrl, title: candidate.name || 'Uploaded resume' })}
                        >
                          View resume
                        </button>
                        <button type="button" className={detailPage.btnSecondary} onClick={clearUploadedResume}>
                          Clear uploaded data
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <label className={detailPage.fieldLabel}>
                  Notes
                  <textarea className={`${detailPage.fieldTextarea} mt-1`} rows={2} value={candidate.notes} onChange={(e) => setCandidate({ ...candidate, notes: e.target.value })} />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button className={detailPage.btnPrimary} disabled={scanning}>Upload resume for requester review</button>
                  {(candidate.resumeUrl || candidate.name || candidate.email) && (
                    <button type="button" className={detailPage.btnSecondary} onClick={clearUploadedResume}>
                      Clear uploaded data
                    </button>
                  )}
                </div>
              </form>
            )}

            <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
              <p className={detailPage.sectionLabel}>Candidates</p>
              {applications.length === 0 && <p className="text-sm text-slate-500">No candidates added yet.</p>}
              {applications.map((app: any) => (
                <div key={app.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{app.candidate?.name}</p>
                    <p className="text-xs text-slate-500">{app.candidate?.email} · {app.candidate?.phone || 'No phone'}</p>
                    <p className="text-xs text-slate-400">
                      Source: {(app.submissions || []).map((s: any) => `${s.sourceType}${s.consultancy ? ` / ${s.consultancy.name}` : ''}`).join(', ')} · {statusLabel(app.status)}
                    </p>
                    {app.candidate?.resumeUrl && (
                      <button
                        type="button"
                        className="mt-1 text-xs text-indigo-600"
                        onClick={() => setPreviewResume({ url: app.candidate.resumeUrl, title: app.candidate?.name || 'Resume' })}
                      >
                        View resume
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </section>
          </div>
        )}

        {step === 'shortlist' && (
          <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
            <p className={detailPage.sectionLabel}>Requester shortlist</p>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Review each uploaded resume in the view window, then shortlist. Shortlisted candidates move to interview scheduling.
            </p>
            {applications.map((app: any) => (
              <div key={app.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{app.candidate?.name}</p>
                    <p className="text-xs text-slate-500">{app.candidate?.email} · {app.candidate?.currentCompany || 'Company not set'} · {statusLabel(app.status)}</p>
                    {app.candidate?.resumeUrl ? (
                      <button
                        type="button"
                        className={`${detailPage.btnSecondary} mt-2`}
                        onClick={() => setPreviewResume({ url: app.candidate.resumeUrl, title: app.candidate?.name || 'Resume' })}
                      >
                        View resume
                      </button>
                    ) : (
                      <p className="mt-1 text-xs text-rose-600">No resume uploaded.</p>
                    )}
                    {app.screeningRemarks && <p className="mt-1 text-xs text-slate-500">{app.screeningRemarks}</p>}
                  </div>
                  {data.canReview && ['received', 'under_review', 'on_hold'].includes(app.status) && (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className={detailPage.btnPrimary} onClick={() => act(() => api.put(`/recruitment/applications/${app.id}/review`, { status: 'shortlisted' }).then(() => undefined), `${app.candidate?.name} shortlisted`)}>
                        Shortlist
                      </button>
                      <button type="button" className={detailPage.btnSecondary} onClick={() => act(() => api.put(`/recruitment/applications/${app.id}/review`, { status: 'on_hold' }).then(() => undefined), `${app.candidate?.name} put on hold`)}>
                        Hold
                      </button>
                      <button type="button" className="inline-flex items-center justify-center rounded-lg border border-rose-200 px-3 py-2 text-sm font-medium text-rose-600" onClick={() => act(() => api.put(`/recruitment/applications/${app.id}/review`, { status: 'not_suitable' }).then(() => undefined), `${app.candidate?.name} marked not suitable`)}>
                        Not suitable
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {!data.canReview && pendingReview.length > 0 && (
              <p className="text-sm text-amber-700">Waiting for {data.requestedBy?.name || 'the requester'} or the department HOD to shortlist uploaded resumes.</p>
            )}
            {schedulable.length > 0 && (
              <div className="flex justify-end">
                <button type="button" className={detailPage.btnPrimary} onClick={() => goTo('interviews')}>Continue to interview scheduling</button>
              </div>
            )}
          </section>
        )}

        {step === 'interviews' && (
          <div className="space-y-4">
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className={detailPage.sectionLabel}>Interviews</p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Book one round, all remaining rounds, or the same rounds for several candidates. Rounds follow {evaluationTemplate.name}.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {evaluationTemplate.rounds.map((round) => `${round.order}. ${round.name}`).join(' · ')}
                    {data?.defaultEvaluationTemplateId === evaluationTemplate.id ? ' · Default template' : ''}
                    {' · '}
                    <Link to="/recruitment/evaluation-templates" className="font-medium text-indigo-600">Evaluation templates</Link>
                  </p>
                </div>
                {isHr && (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={detailPage.btnSecondary} onClick={() => openSchedule(schedulable[0]?.id || '', { bulk: true })} disabled={!schedulable.length}>
                      Bulk schedule
                    </button>
                    <button type="button" className={detailPage.btnPrimary} onClick={() => openSchedule(schedulable[0]?.id || '')} disabled={!schedulable.length}>
                      Schedule interview
                    </button>
                  </div>
                )}
              </div>
            </section>

            <section className="space-y-3">
              {schedulable.length === 0 && (
                <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-5 text-sm text-slate-500 dark:border-slate-600 dark:bg-slate-800">
                  No shortlisted candidates yet. The requester must shortlist resumes before interviews can be scheduled.
                </p>
              )}
              {schedulable.map((app: any) => (
                <div key={app.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-slate-900 dark:text-slate-100">{app.candidate?.name}</p>
                      <p className="text-xs text-slate-500">{app.candidate?.email}</p>
                      {app.candidate?.resumeUrl && (
                        <button
                          type="button"
                          className="mt-1 text-xs text-indigo-600"
                          onClick={() => setPreviewResume({ url: app.candidate.resumeUrl, title: app.candidate?.name || 'Resume' })}
                        >
                          View resume
                        </button>
                      )}
                    </div>
                    {isHr && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={detailPage.btnSecondary}
                          onClick={() => openSchedule(app.id, { allRounds: true })}
                          disabled={!remainingStagesFor(app, stages).length}
                        >
                          All remaining rounds
                        </button>
                        <button
                          type="button"
                          className={detailPage.btnSecondary}
                          onClick={() => openSchedule(app.id)}
                          disabled={!remainingStagesFor(app, stages).length}
                        >
                          {liveInterviews(app).length ? 'Schedule next round' : 'Schedule interview'}
                        </button>
                      </div>
                    )}
                  </div>
                  {(app.interviews || []).length === 0 && (
                    <p className="mt-3 rounded-lg border border-dashed border-slate-300 px-3 py-4 text-sm text-slate-500 dark:border-slate-600">
                      No interview scheduled for this candidate yet. Book the next round, or schedule all remaining rounds in one go.
                    </p>
                  )}
                  <ul className="mt-3 space-y-3">
                    {(app.interviews || []).map((iv: any) => {
                      const canGiveFeedback = ((iv.interviewerIds || []).includes(user?.id) || isHr)
                        && !(iv.evaluations || []).some((ev: any) => ev.interviewerId === user?.id);
                      const pending = (iv.interviewers || [])
                        .filter((member: any) => !(iv.evaluations || []).some((ev: any) => ev.interviewerId === member.id))
                        .map((member: any) => member.name);
                      const rescheduleCount = Number(iv.rescheduleCount || 0);
                      const reschedulesRemaining = Math.max(0, Number(iv.reschedulesRemaining ?? (MAX_RESCHEDULES_PER_ROUND - rescheduleCount)));
                      return (
                        <li key={iv.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="font-medium text-slate-900 dark:text-slate-100">{iv.stage?.name}</p>
                              <p className="text-sm text-slate-600 dark:text-slate-300">
                                {new Date(iv.scheduledAt).toLocaleString()} · {iv.durationMinutes || 60} min · {iv.mode}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                                {statusLabel(iv.status)}
                              </span>
                              {iv.candidateConfirmation && iv.status !== 'cancelled' && iv.status !== 'completed' && (
                                <span
                                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${CONFIRMATION_BADGE[iv.candidateConfirmation.response]?.className || ''}`}
                                  title={[
                                    iv.candidateConfirmation.preferredSlot && `Prefers: ${iv.candidateConfirmation.preferredSlot}`,
                                    iv.candidateConfirmation.note && `Note: ${iv.candidateConfirmation.note}`,
                                  ].filter(Boolean).join('\n') || undefined}
                                >
                                  {CONFIRMATION_BADGE[iv.candidateConfirmation.response]?.label || iv.candidateConfirmation.response}
                                </span>
                              )}
                              {isHr && iv.status !== 'completed' && iv.status !== 'cancelled' && (
                                <button
                                  type="button"
                                  className={`${detailPage.btnSecondary} disabled:cursor-not-allowed disabled:opacity-50`}
                                  disabled={reschedulesRemaining <= 0}
                                  title={reschedulesRemaining <= 0 ? 'Both reschedules for this round are already used' : `${reschedulesRemaining} reschedule${reschedulesRemaining === 1 ? '' : 's'} left`}
                                  onClick={() => {
                                    setReschedule({
                                      id: iv.id,
                                      scheduledAt: '',
                                      durationMinutes: iv.durationMinutes || 60,
                                      mode: iv.mode || 'online',
                                      location: iv.location || '',
                                      meetingLink: iv.meetingLink || '',
                                      candidateName: app.candidate?.name,
                                      stageName: iv.stage?.name,
                                      rescheduleCount,
                                      reschedulesRemaining,
                                    });
                                    setConfirmReschedule(false);
                                  }}
                                >
                                  {reschedulesRemaining <= 0 ? 'No reschedules left' : 'Reschedule'}
                                </button>
                              )}
                            </div>
                          </div>
                          {iv.candidateConfirmation && ['reschedule_requested', 'declined'].includes(iv.candidateConfirmation.response)
                            && (iv.candidateConfirmation.preferredSlot || iv.candidateConfirmation.note) && (
                            <p className="mt-2 rounded-lg bg-orange-50 px-3 py-2 text-xs text-orange-900 dark:bg-orange-900/20 dark:text-orange-200">
                              {iv.candidateConfirmation.preferredSlot && <>Prefers: <strong>{iv.candidateConfirmation.preferredSlot}</strong>. </>}
                              {iv.candidateConfirmation.note}
                            </p>
                          )}
                          <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            <Detail label="Panel" value={(iv.interviewers || []).map((u: any) => u.name).join(', ') || 'Assigned'} />
                            <Detail label="Mode" value={iv.mode} />
                            <Detail label="Meeting link" value={iv.meetingLink} />
                            <Detail label="Location" value={iv.location} />
                            <Detail label="Reschedules" value={`${rescheduleCount} of ${MAX_RESCHEDULES_PER_ROUND} used`} />
                          </div>
                          <div className="mt-4 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className={detailPage.fieldLabel}>Panel feedback</p>
                              {canGiveFeedback && (
                                <button
                                  type="button"
                                  className={detailPage.btnPrimary}
                                  onClick={() => setEvalForm({ ...emptyEvalForm(resolveRound(evaluationTemplate, iv.stage)), scheduleId: iv.id })}
                                >
                                  Submit evaluation
                                </button>
                              )}
                            </div>
                            {(iv.evaluations || []).length === 0 && (
                              <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                                No panel feedback submitted yet.
                                {pending.length ? ` Waiting for ${pending.join(', ')}.` : ' Assigned interviewers can submit feedback from this interview.'}
                              </p>
                            )}
                            {(iv.evaluations || []).map((ev: any) => {
                              const scores = parseScores(ev.scores);
                              const round = resolveRound(evaluationTemplate, iv.stage);
                              const criteria = scores.criteria && typeof scores.criteria === 'object' ? scores.criteria : null;
                              return (
                                <div key={ev.id} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                                  <p className="font-medium">{ev.interviewer?.name || 'Panel member'} · {ev.recommendation || 'No recommendation'}</p>
                                  {criteria ? (
                                    <>
                                      <p className="text-xs text-slate-500">
                                        Round total {scores.roundTotal ?? averageRoundScore([ev]) ?? '—'} / {scores.maxMarks || round.maxMarks}
                                        {scores.passMark ? ` · Pass mark ${scores.passMark}` : ''}
                                        {scores.passed === false ? ' · Below pass mark' : scores.passed ? ' · Pass' : ''}
                                      </p>
                                      <ul className="mt-1 space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                                        {round.criteria.map((item) => {
                                          const cell = criteria[item.key];
                                          const rating = cell?.rating ?? cell;
                                          return (
                                            <li key={item.key}>
                                              {item.name}: {rating ?? '—'} / {item.maxMarks}
                                              {cell?.notes ? ` · ${cell.notes}` : ''}
                                            </li>
                                          );
                                        })}
                                      </ul>
                                    </>
                                  ) : (
                                    <p className="text-xs text-slate-500">
                                      Technical {scores.technical ?? '—'} · Communication {scores.communication ?? '—'}
                                    </p>
                                  )}
                                  {ev.strengths && <p className="mt-1 text-xs">Strengths: {ev.strengths}</p>}
                                  {ev.improvements && <p className="text-xs">Improvements: {ev.improvements}</p>}
                                  {ev.remarks && <p className="text-xs">Remarks: {ev.remarks}</p>}
                                </div>
                              );
                            })}
                            {pending.length > 0 && (iv.evaluations || []).length > 0 && (
                              <p className="text-xs text-slate-500">Still waiting for feedback from {pending.join(', ')}.</p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  {interviewFinished(app) && (() => {
                    const summary = candidateGrandTotal(app, evaluationTemplate);
                    const draft = closeoutDrafts[app.id] || app.evaluationCloseout || {};
                    return (
                      <div className="mt-4 space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                        <p className={detailPage.fieldLabel}>Candidate evaluation sheet</p>
                        <div className="overflow-x-auto">
                          <table className="min-w-full text-left text-sm">
                            <thead>
                              <tr className="text-xs uppercase tracking-wider text-slate-400">
                                <th className="py-1 pr-3 font-medium">Round</th>
                                <th className="py-1 pr-3 font-medium">Score</th>
                                <th className="py-1 font-medium">Result (P / H / R)</th>
                              </tr>
                            </thead>
                            <tbody>
                              {summary.rounds.map((row) => (
                                <tr key={row.round.key} className="border-t border-slate-100 dark:border-slate-700">
                                  <td className="py-1.5 pr-3">{row.round.order}. {row.round.name}</td>
                                  <td className="py-1.5 pr-3">{row.score == null ? '—' : `${row.score} / ${row.round.maxMarks}`}</td>
                                  <td className="py-1.5">{row.result}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <p className="text-sm text-slate-700 dark:text-slate-200">
                          Grand total {summary.total == null ? '—' : `${summary.total} / ${evaluationTemplate.totalMarks}`}
                          {summary.total != null ? ` · ${hireRecommendation(summary.total, evaluationTemplate)}` : ''}
                        </p>
                        <p className="text-xs text-slate-500">
                          {evaluationTemplate.finalDecision.strongHireMin}+ Strong hire · {evaluationTemplate.finalDecision.hireMin}–{evaluationTemplate.finalDecision.strongHireMin - 1} Hire · below {evaluationTemplate.finalDecision.hireMin} Do not hire
                        </p>
                        {isHr && (
                          <form
                            className="grid gap-3 sm:grid-cols-2"
                            onSubmit={(e: FormEvent) => {
                              e.preventDefault();
                              void act(() => api.put(`/recruitment/applications/${app.id}/evaluation-closeout`, draft).then(() => undefined), 'Final evaluation saved');
                            }}
                          >
                            <label className={detailPage.fieldLabel}>
                              Offered CTC
                              <input className={`${detailPage.fieldInput} mt-1`} value={draft.offeredCtc || ''} onChange={(e) => setCloseoutDrafts((rows) => ({ ...rows, [app.id]: { ...draft, offeredCtc: e.target.value } }))} />
                            </label>
                            <label className={detailPage.fieldLabel}>
                              Joining date
                              <input type="date" className={`${detailPage.fieldInput} mt-1`} value={draft.joiningDate || ''} onChange={(e) => setCloseoutDrafts((rows) => ({ ...rows, [app.id]: { ...draft, joiningDate: e.target.value } }))} />
                            </label>
                            <label className={`${detailPage.fieldLabel} sm:col-span-2`}>
                              Approved by (name, signature, date)
                              <input className={`${detailPage.fieldInput} mt-1`} value={draft.approvedBy || ''} onChange={(e) => setCloseoutDrafts((rows) => ({ ...rows, [app.id]: { ...draft, approvedBy: e.target.value } }))} />
                            </label>
                            <label className={`${detailPage.fieldLabel} sm:col-span-2`}>
                              Director's remarks
                              <textarea className={`${detailPage.fieldTextarea} mt-1`} value={draft.directorRemarks || ''} onChange={(e) => setCloseoutDrafts((rows) => ({ ...rows, [app.id]: { ...draft, directorRemarks: e.target.value } }))} />
                            </label>
                            <label className={detailPage.fieldLabel}>
                              Director's decision
                              <select className={`${detailPage.fieldSelect} mt-1`} value={draft.directorDecision || ''} onChange={(e) => setCloseoutDrafts((rows) => ({ ...rows, [app.id]: { ...draft, directorDecision: e.target.value } }))}>
                                <option value="">Select decision</option>
                                {evaluationTemplate.directorDecisions.map((item) => (
                                  <option key={item.value} value={item.value}>{item.label}</option>
                                ))}
                              </select>
                            </label>
                            <label className={detailPage.fieldLabel}>
                              Director signature
                              <input className={`${detailPage.fieldInput} mt-1`} value={draft.directorSignature || ''} onChange={(e) => setCloseoutDrafts((rows) => ({ ...rows, [app.id]: { ...draft, directorSignature: e.target.value } }))} />
                            </label>
                            <label className={`${detailPage.fieldLabel} sm:col-span-2`}>
                              Operations Head signature, if Director is not available
                              <input className={`${detailPage.fieldInput} mt-1`} value={draft.operationsHeadSignature || ''} onChange={(e) => setCloseoutDrafts((rows) => ({ ...rows, [app.id]: { ...draft, operationsHeadSignature: e.target.value } }))} />
                            </label>
                            <div className="sm:col-span-2">
                              <button className={detailPage.btnSecondary}>Save final decision</button>
                            </div>
                          </form>
                        )}
                      </div>
                    );
                  })()}
                  {isHr && interviewFinished(app) && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {!singleDirectClose && (
                        <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
                          <input
                            type="checkbox"
                            checked={closeIds.includes(app.id) || occupyingOfferSlot(app.status)}
                            disabled={occupyingOfferSlot(app.status) || (!closeIds.includes(app.id) && remainingSlots <= closeIds.filter((id) => !selectedForOffer.some((row: any) => row.id === id)).length)}
                            onChange={() => toggleCloseCandidate(app.id)}
                          />
                          Select for offer
                        </label>
                      )}
                      {singleDirectClose && (
                        <p className="text-sm text-slate-600 dark:text-slate-300">This is the only interviewed candidate, so they will be assigned to the offer form.</p>
                      )}
                      {!occupyingOfferSlot(app.status) && (
                        <button type="button" className={detailPage.btnSecondary} onClick={() => act(() => api.put(`/recruitment/applications/${app.id}`, { status: 'rejected' }).then(() => undefined), `${app.candidate?.name} not selected`)}>
                          Not selected
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </section>
            {isHr && (
              <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
                <p className={detailPage.sectionLabel}>Close to offer</p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {singleDirectClose
                    ? 'One interviewed candidate is ready. Closing will assign them directly on the offer form.'
                    : `This role needs ${positions} ${positions === 1 ? 'person' : 'people'}. Select up to ${positions} interviewed candidate${positions === 1 ? '' : 's'} to move to offer.`}
                  {remainingSlots < positions ? ` ${selectedForOffer.length} already selected.` : ''}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  Selected {assignableCloseIds.length} of {positions}. Interviewed candidates stay listed until you close this stage.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={detailPage.btnPrimary}
                    disabled={!assignableCloseIds.length}
                    onClick={() => void closeToOffer()}
                  >
                    Close to offer
                  </button>
                  {offerReady && (
                    <button type="button" className={detailPage.btnSecondary} onClick={() => goTo('offer')}>
                      Open offer stage
                    </button>
                  )}
                </div>
              </section>
            )}
          </div>
        )}

        {step === 'offer' && (
          <div className="space-y-4">
            {isHr && (
              <form
                className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800"
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  void act(() => api.put(`/recruitment/applications/${offer.applicationId}/offer`, offer).then(() => undefined), 'Offer record saved');
                }}
              >
                <p className={detailPage.sectionLabel}>Offer letter</p>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  This requisition can offer {positions} {positions === 1 ? 'candidate' : 'candidates'}. Upload the offer letter and set the joining date. The mail uses the saved offer template.
                </p>
                {offerApps.length > 1 ? (
                  <label className={detailPage.fieldLabel}>
                    Candidate
                    <select className={`${detailPage.fieldSelect} mt-1`} value={offer.applicationId} onChange={(e) => fillOffer(e.target.value)} required>
                      <option value="">Select candidate</option>
                      {offerApps.map((a: any) => <option key={a.id} value={a.id}>{a.candidate?.name}</option>)}
                    </select>
                  </label>
                ) : (
                  <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-900">
                    <p className={detailPage.fieldLabel}>Assigned candidate</p>
                    <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                      {offerApps[0]?.candidate?.name || applications.find((a: any) => a.id === offer.applicationId)?.candidate?.name || 'Waiting for the closed candidate'}
                    </p>
                  </div>
                )}
                {offer.applicationId && (
                  <div className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-3 dark:bg-slate-900">
                    <Detail label="Candidate name" value={applications.find((a: any) => a.id === offer.applicationId)?.candidate?.name} />
                    <Detail label="Email" value={applications.find((a: any) => a.id === offer.applicationId)?.candidate?.email} />
                    <Detail label="Phone" value={applications.find((a: any) => a.id === offer.applicationId)?.candidate?.phone} />
                    <Detail label="Department" value={data.department?.name} />
                    <Detail label="Employment type" value={data.employmentType} />
                    <Detail label="Work location" value={data.workLocation} />
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className={detailPage.fieldLabel}>Designation<input className={`${detailPage.fieldInput} mt-1`} value={offer.designation} onChange={(e) => setOffer({ ...offer, designation: e.target.value })} /></label>
                  <label className={detailPage.fieldLabel}>Offered CTC<input className={`${detailPage.fieldInput} mt-1`} value={offer.offeredCtc} onChange={(e) => setOffer({ ...offer, offeredCtc: e.target.value })} required /></label>
                  <label className={detailPage.fieldLabel}>Reporting manager<input className={`${detailPage.fieldInput} mt-1`} value={offer.reportingManager} onChange={(e) => setOffer({ ...offer, reportingManager: e.target.value })} /></label>
                  <label className={detailPage.fieldLabel}>
                    Joining date
                    <DateCalendarPicker
                      value={offer.joiningDate}
                      onChange={(joiningDate) => setOffer({ ...offer, joiningDate })}
                    />
                  </label>
                  <label className={detailPage.fieldLabel}>
                    Offer status
                    <select className={`${detailPage.fieldSelect} mt-1`} value={offer.status} onChange={(e) => setOffer({ ...offer, status: e.target.value })}>
                      <option value="draft">Draft</option>
                      <option value="pending_approval">Pending approval</option>
                      <option value="approved">Approved</option>
                      <option value="released">Released</option>
                      <option value="accepted">Accepted</option>
                      <option value="declined">Declined</option>
                      <option value="joined">Joined</option>
                      <option value="did_not_join">Did not join</option>
                    </select>
                  </label>
                </div>
                <label className={detailPage.fieldLabel}>
                  Additional terms for the letter and record
                  <textarea className={`${detailPage.fieldTextarea} mt-1`} rows={3} value={offer.notes} onChange={(e) => setOffer({ ...offer, notes: e.target.value })} placeholder="Notice, joining conditions, or other record notes" />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className={detailPage.fieldLabel}>
                    Offer letter
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,image/*"
                      className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const uploaded = await uploadOfferFile(file);
                          setOffer((current) => ({ ...current, letterUrl: uploaded.url, letterName: uploaded.name }));
                        } catch (err: any) {
                          setError(err?.response?.data?.error || 'Offer letter upload failed');
                        }
                      }}
                    />
                    {offer.letterUrl && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-slate-600">{offer.letterName || 'Offer letter uploaded'}</span>
                        <button type="button" className="text-indigo-600" onClick={() => setPreviewResume({ url: offer.letterUrl, title: offer.letterName || 'Offer letter' })}>
                          View letter
                        </button>
                        <button type="button" className="text-rose-600" onClick={() => setOffer({ ...offer, letterUrl: '', letterName: '' })}>
                          Delete
                        </button>
                      </div>
                    )}
                  </label>
                  <label className={detailPage.fieldLabel}>
                    Extra attachments
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,image/*"
                      className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const uploaded = await uploadOfferFile(file);
                          setOffer((current) => ({ ...current, attachments: [...current.attachments, uploaded] }));
                        } catch (err: any) {
                          setError(err?.response?.data?.error || 'Attachment upload failed');
                        }
                        e.target.value = '';
                      }}
                    />
                    <ul className="mt-2 space-y-1 text-xs">
                      {offer.attachments.map((file) => (
                        <li key={file.url} className="flex flex-wrap items-center gap-2">
                          <span className="text-slate-600">{file.name}</span>
                          <button type="button" className="text-rose-600" onClick={() => setOffer({ ...offer, attachments: offer.attachments.filter((row) => row.url !== file.url) })}>
                            Delete
                          </button>
                        </li>
                      ))}
                      {offer.attachments.length === 0 && <li className="text-slate-400">No extra attachments.</li>}
                    </ul>
                  </label>
                </div>
                <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className={detailPage.sectionLabel}>Current mail preview</p>
                      <p className="mt-1 text-xs text-slate-500">This preview uses the generic offer template with this candidate’s current details.</p>
                    </div>
                    {isHr && (
                      <Link to="/recruitment/offer-template" className="text-xs font-medium text-indigo-600">
                        Edit offer template
                      </Link>
                    )}
                  </div>
                  <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-100">{offerPreviewSubject}</p>
                  <pre className="mt-2 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">{offerPreviewBody}</pre>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className={detailPage.btnSecondary}>Save offer record</button>
                  <button
                    type="button"
                    className={detailPage.btnPrimary}
                    disabled={!offer.applicationId || !offer.offeredCtc || !offer.letterUrl}
                    onClick={() => act(
                      () => api.post(`/recruitment/applications/${offer.applicationId}/offer/send`, offer).then(() => undefined),
                      'Offer letter sent to the candidate',
                    )}
                  >
                    Send offer letter
                  </button>
                </div>
              </form>
            )}
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
              <p className={detailPage.sectionLabel}>Offer records</p>
              <ul className="mt-3 space-y-2 text-sm">
                {applications.filter((app: any) => app.offer).map((app: any) => (
                  <li key={app.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {app.candidate?.name} · {statusLabel(app.offer.status)} · CTC {app.offer.offeredCtc || '—'} · joining {app.offer.joiningDate ? new Date(app.offer.joiningDate).toLocaleDateString() : '—'}
                    </span>
                    {isHr && (
                      <button type="button" className="text-xs text-indigo-600" onClick={() => fillOffer(app.id)}>
                        Edit offer
                      </button>
                    )}
                  </li>
                ))}
                {applications.every((app: any) => !app.offer) && <li className="text-slate-500">No offer records yet.</li>}
              </ul>
            </section>
          </div>
        )}

        <section className="mt-4 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
          <button
            type="button"
            className="flex w-full items-center justify-between px-5 py-3 text-left"
            onClick={() => setActivityOpen((v) => !v)}
          >
            <span className={detailPage.sectionLabel}>Activity</span>
            <span className="text-xs text-slate-500">{activityOpen ? 'Hide' : `Show ${(data.activities || []).length} updates`}</span>
          </button>
          {activityOpen && (
            <ul className="space-y-1 border-t border-slate-200 px-5 py-3 text-xs text-slate-500 dark:border-slate-700">
              {(data.activities || []).map((a: any) => (
                <li key={a.id}>{new Date(a.createdAt).toLocaleString()} · {a.message}</li>
              ))}
              {(data.activities || []).length === 0 && <li>No activity recorded yet.</li>}
            </ul>
          )}
        </section>
      </div>

      {scheduleOpen && isHr && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <button type="button" className="absolute inset-0 bg-slate-900/40" aria-label="Close schedule drawer" onClick={() => setScheduleOpen(false)} />
          <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col overflow-hidden bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-700">
              <div>
                <p className={detailPage.sectionLabel}>Schedule interview</p>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {scheduleScope === 'bulk' ? 'Book several candidates' : roundMode === 'all' ? 'Book all remaining rounds' : 'Book the next round'}
                </h2>
              </div>
              <button type="button" className={detailPage.btnGhost} onClick={() => setScheduleOpen(false)}>Close</button>
            </div>
            <form
              className="flex min-h-0 flex-1 flex-col"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                const items = buildScheduleItems();
                if (!items.length) {
                  setError('Choose at least one candidate and remaining round.');
                  return;
                }
                if (items.some((item) => !item.scheduledAt)) {
                  setError('Set a date and time for every slot.');
                  return;
                }
                if (items.some((item) => !item.interviewerIds.length)) {
                  setError('Assign a panel for every round before scheduling.');
                  return;
                }
                void act(
                  () => api.post(`/recruitment/requisitions/${id}/interviews/bulk`, { items }).then((res) => {
                    const failed = res.data?.failed || [];
                    if (failed.length) {
                      setError(failed.map((row: any) => row.error).join(' '));
                    }
                  }),
                  `${items.length} interview${items.length === 1 ? '' : 's'} scheduled. Panel members and candidates will be notified.`,
                ).then(async (ok) => {
                  if (!ok) return;
                  if (scheduleScope === 'one' && roundMode === 'one' && schedule.applicationId) {
                    const fresh = await api.get(`/recruitment/requisitions/${id}`);
                    const app = (fresh.data.applications || []).find((row: any) => row.id === schedule.applicationId);
                    const next = remainingStagesFor(app, fresh.data.stages || [])[0];
                    if (next) {
                      setData(fresh.data);
                      setStages(fresh.data.stages || []);
                      setSchedule((current) => ({
                        ...current,
                        stageId: next.id,
                        scheduledAt: '',
                        interviewerIds: next.interviewerIds || [],
                      }));
                      setSlots({});
                      setSamePanelIds(next.interviewerIds || []);
                      setNotice(`${app?.candidate?.name || 'Candidate'} next round is ready to book.`);
                      return;
                    }
                  }
                  setScheduleOpen(false);
                });
              }}
            >
              <div className="min-h-0 flex-1 space-y-4 overflow-auto px-5 py-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={scheduleScope === 'one' ? detailPage.btnPrimary : detailPage.btnSecondary}
                    onClick={() => {
                      setScheduleScope('one');
                      setBulkIds(schedule.applicationId ? [schedule.applicationId] : []);
                    }}
                  >
                    One candidate
                  </button>
                  <button
                    type="button"
                    className={scheduleScope === 'bulk' ? detailPage.btnPrimary : detailPage.btnSecondary}
                    onClick={() => {
                      setScheduleScope('bulk');
                      setBulkIds(schedulable.map((app: any) => app.id));
                    }}
                  >
                    Several candidates
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={roundMode === 'one' ? detailPage.btnPrimary : detailPage.btnSecondary} onClick={() => setRoundMode('one')}>
                    One round
                  </button>
                  <button type="button" className={roundMode === 'all' ? detailPage.btnPrimary : detailPage.btnSecondary} onClick={() => setRoundMode('all')}>
                    All remaining rounds
                  </button>
                </div>

                {scheduleScope === 'one' ? (
                  <label className={detailPage.fieldLabel}>
                    Candidate
                    <select
                      className={`${detailPage.fieldSelect} mt-1`}
                      value={schedule.applicationId}
                      onChange={(e) => {
                        const app = applications.find((row: any) => row.id === e.target.value);
                        const remaining = remainingStagesFor(app, stages);
                        const stage = remaining[0] || stages[0];
                        setSchedule({ ...schedule, applicationId: e.target.value, stageId: stage?.id || '', interviewerIds: stage?.interviewerIds || [], scheduledAt: '' });
                        setSlots({});
                      }}
                      required
                    >
                      <option value="">Select candidate</option>
                      {schedulable.map((a: any) => <option key={a.id} value={a.id}>{a.candidate?.name}</option>)}
                    </select>
                  </label>
                ) : (
                  <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                    <div className="flex items-center justify-between gap-2">
                      <p className={detailPage.fieldLabel}>Candidates</p>
                      <button
                        type="button"
                        className="text-xs font-medium text-indigo-600"
                        onClick={() => setBulkIds(bulkIds.length === schedulable.length ? [] : schedulable.map((app: any) => app.id))}
                      >
                        {bulkIds.length === schedulable.length ? 'Clear all' : 'Select all'}
                      </button>
                    </div>
                    <ul className="mt-2 max-h-40 space-y-1 overflow-auto">
                      {schedulable.map((app: any) => (
                        <li key={app.id}>
                          <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-900">
                            <input
                              type="checkbox"
                              checked={bulkIds.includes(app.id)}
                              onChange={() => setBulkIds((current) => current.includes(app.id) ? current.filter((item) => item !== app.id) : [...current, app.id])}
                            />
                            <span>{app.candidate?.name}</span>
                            <span className="text-xs text-slate-500">{remainingStagesFor(app, stages).length} round{remainingStagesFor(app, stages).length === 1 ? '' : 's'} left</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {roundMode === 'one' && (
                  <label className={detailPage.fieldLabel}>
                    Round
                    <select
                      className={`${detailPage.fieldSelect} mt-1`}
                      value={schedule.stageId}
                      onChange={(e) => {
                        const stage = stages.find((s) => s.id === e.target.value);
                        setSchedule({ ...schedule, stageId: e.target.value, interviewerIds: stage?.interviewerIds || [] });
                      }}
                      required
                    >
                      <option value="">Select round</option>
                      {(scheduleScope === 'one' ? oneRoundOptions : stages).map((s) => <option key={s.id} value={s.id}>{s.roundOrder}. {s.name}</option>)}
                    </select>
                  </label>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className={detailPage.fieldLabel}>Duration (minutes)<input type="number" className={`${detailPage.fieldInput} mt-1`} value={schedule.durationMinutes} onChange={(e) => setSchedule({ ...schedule, durationMinutes: Number(e.target.value) })} /></label>
                  <label className={detailPage.fieldLabel}>
                    Mode
                    <select className={`${detailPage.fieldSelect} mt-1`} value={schedule.mode} onChange={(e) => setSchedule({ ...schedule, mode: e.target.value })}>
                      <option value="online">Online</option>
                      <option value="offline">Offline</option>
                    </select>
                  </label>
                  <label className={`${detailPage.fieldLabel} sm:col-span-2`}>Meeting link<input className={`${detailPage.fieldInput} mt-1`} value={schedule.meetingLink} onChange={(e) => setSchedule({ ...schedule, meetingLink: e.target.value })} /></label>
                  <label className={`${detailPage.fieldLabel} sm:col-span-2`}>Location / address<input className={`${detailPage.fieldInput} mt-1`} value={schedule.location} onChange={(e) => setSchedule({ ...schedule, location: e.target.value })} /></label>
                </div>

                <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
                  <input type="checkbox" checked={useSamePanel} onChange={(e) => setUseSamePanel(e.target.checked)} />
                  Use the same interviewer panel for every selected candidate and round
                </label>
                {useSamePanel && (
                  <PanelPicker users={users} value={samePanelIds} onChange={setSamePanelIds} emptyLabel="Assign the shared panel" />
                )}
                {!useSamePanel && scheduleScope === 'one' && roundMode === 'one' && (
                  <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800">
                    Panel for this round: {panelNames.join(', ') || 'Add or edit rounds below and assign the panel before scheduling.'}
                  </div>
                )}
                {!useSamePanel && (scheduleScope === 'bulk' || roundMode === 'all') && (
                  <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Each round keeps its assigned panel. After that, only the date and time change per candidate.
                  </p>
                )}

                <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <p className={detailPage.fieldLabel}>Date and time</p>
                  {scheduleScope === 'one' && roundMode === 'one' && (
                    <InterviewDateTimePicker
                      value={slots.one || schedule.scheduledAt}
                      onChange={(scheduledAt) => {
                        setSlots({ ...slots, one: scheduledAt });
                        setSchedule({ ...schedule, scheduledAt });
                      }}
                      required
                    />
                  )}
                  {scheduleScope === 'one' && roundMode === 'all' && remainingForSelected.map((stage) => (
                    <label key={stage.id} className={detailPage.fieldLabel}>
                      {stage.roundOrder}. {stage.name}
                      <InterviewDateTimePicker
                        value={slots[stage.id] || ''}
                        onChange={(scheduledAt) => setSlots((current) => ({ ...current, [stage.id]: scheduledAt }))}
                        required
                      />
                    </label>
                  ))}
                  {scheduleScope === 'bulk' && roundMode === 'one' && bulkIds.map((applicationId) => {
                    const app = applications.find((row: any) => row.id === applicationId);
                    const remaining = remainingStagesFor(app, stages);
                    const stage = remaining.find((row) => row.id === schedule.stageId);
                    if (!stage) {
                      return (
                        <p key={applicationId} className="text-xs text-slate-500">
                          {app?.candidate?.name}: this round is already scheduled.
                        </p>
                      );
                    }
                    return (
                      <label key={applicationId} className={detailPage.fieldLabel}>
                        {app?.candidate?.name} · {stage.name}
                        <InterviewDateTimePicker
                          value={slots[applicationId] || ''}
                          onChange={(scheduledAt) => setSlots((current) => ({ ...current, [applicationId]: scheduledAt }))}
                          required
                        />
                      </label>
                    );
                  })}
                  {scheduleScope === 'bulk' && roundMode === 'all' && bulkIds.map((applicationId) => {
                    const app = applications.find((row: any) => row.id === applicationId);
                    const remaining = remainingStagesFor(app, stages);
                    return (
                      <div key={applicationId} className="space-y-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{app?.candidate?.name}</p>
                        {remaining.length === 0 && <p className="text-xs text-slate-500">All rounds are already scheduled.</p>}
                        {remaining.map((stage) => (
                          <label key={`${applicationId}:${stage.id}`} className={detailPage.fieldLabel}>
                            {stage.roundOrder}. {stage.name}
                            <InterviewDateTimePicker
                              value={slots[`${applicationId}:${stage.id}`] || ''}
                              onChange={(scheduledAt) => setSlots((current) => ({ ...current, [`${applicationId}:${stage.id}`]: scheduledAt }))}
                              required
                            />
                          </label>
                        ))}
                      </div>
                    );
                  })}
                  {scheduleScope === 'one' && roundMode === 'all' && remainingForSelected.length === 0 && (
                    <p className="text-sm text-slate-500">All rounds are already scheduled for this candidate.</p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className={detailPage.fieldLabel}>Rounds and panel</p>
                      <p className="mt-1 text-xs text-slate-500">{evaluationTemplate.name}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {isHr && (
                        <button
                          type="button"
                          className={detailPage.btnSecondary}
                          onClick={() => {
                            setError('');
                            void api.post(`/recruitment/requisitions/${id}/evaluation-template`, { templateId: evaluationTemplate.id, applyRounds: true })
                              .then(async (res) => {
                                setNotice(res.data?.applied
                                  ? `${evaluationTemplate.name} applied. Interview rounds now follow this template.`
                                  : (res.data?.reason || `${evaluationTemplate.name} selected for evaluations.`));
                                await load(true);
                              })
                              .catch((e) => setError(e?.response?.data?.error || 'Failed to apply evaluation template'));
                          }}
                        >
                          Use template rounds
                        </button>
                      )}
                      <button type="button" className={detailPage.btnSecondary} onClick={() => setRoundsOpen((v) => !v)}>
                        {roundsOpen ? 'Hide rounds' : 'Add or edit rounds'}
                      </button>
                    </div>
                  </div>
                  <ul className="mt-2 space-y-2">
                    {stages.map((stage, index) => (
                      <li key={stage.id || `new-${index}`} className="rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700">
                        {roundsOpen ? (
                          <div className="space-y-2">
                            <div className="grid gap-2">
                              <input className={detailPage.fieldInput} value={stage.name || ''} onChange={(e) => updateStage(index, { name: e.target.value })} />
                              <input className={detailPage.fieldInput} value={stage.focus || ''} placeholder="Assessment focus" onChange={(e) => updateStage(index, { focus: e.target.value })} />
                            </div>
                            <PanelPicker users={users} value={stage.interviewerIds || []} onChange={(interviewerIds) => updateStage(index, { interviewerIds })} emptyLabel="Assign this round’s panel" />
                            <button type="button" className="text-sm text-rose-600" disabled={stages.length === 1} onClick={() => setStages((rows) => rows.filter((_, i) => i !== index).map((row, i) => ({ ...row, roundOrder: i + 1 })))}>
                              Remove round
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium">{stage.roundOrder}. {stage.name}</span>
                            <span className="text-xs text-slate-500">{(stage.interviewers || []).map((u: any) => u.name).join(', ') || 'No panel yet'}</span>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                  {roundsOpen && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className={detailPage.btnSecondary} onClick={() => setStages((rows) => [...rows, { name: `Round ${rows.length + 1}`, focus: '', roundOrder: rows.length + 1, interviewerIds: [] }])}>
                        Add round
                      </button>
                      <button type="button" className={detailPage.btnPrimary} onClick={() => act(() => api.put(`/recruitment/requisitions/${id}/stages`, { stages }).then(() => undefined), 'Rounds saved').then((ok) => {
                        if (ok) {
                          setRoundsOpen(false);
                          const next = stages.find((s) => s.id === schedule.stageId) || stages[0];
                          if (next) setSchedule((s) => ({ ...s, stageId: next.id || s.stageId, interviewerIds: next.interviewerIds || [] }));
                        }
                      })}>
                        Save rounds
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-700">
                <button type="button" className={detailPage.btnSecondary} onClick={() => setScheduleOpen(false)}>Cancel</button>
                <button className={detailPage.btnPrimary} disabled={!scheduleReady}>
                  {scheduleItems.length > 1 ? `Schedule ${scheduleItems.length} interviews` : 'Schedule interview'}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {evalForm.scheduleId && (() => {
        const application = applications.find((app: any) => (app.interviews || []).some((iv: any) => iv.id === evalForm.scheduleId));
        const interview = (application?.interviews || []).find((iv: any) => iv.id === evalForm.scheduleId);
        const round = resolveRound(evaluationTemplate, interview?.stage);
        return (
          <CandidateEvaluationForm
            template={evaluationTemplate}
            round={round}
            requisition={data}
            application={application}
            form={evalForm}
            onChange={setEvalForm}
            onClose={() => setEvalForm(emptyEvalForm())}
            onSubmit={() => {
              const criteria = Object.fromEntries(round.criteria.map((item) => [item.key, {
                rating: evalForm.ratings[item.key],
                notes: evalForm.notes[item.key] || '',
              }]));
              void act(() => api.post(`/recruitment/interviews/${evalForm.scheduleId}/evaluations`, {
                recommendation: evalForm.recommendation,
                strengths: evalForm.strengths,
                improvements: evalForm.improvements,
                remarks: evalForm.remarks,
                scores: { templateId: evaluationTemplate.id, roundKey: round.key, criteria },
              }).then(() => undefined), 'Evaluation submitted').then((ok) => {
                if (ok) setEvalForm(emptyEvalForm());
              });
            }}
          />
        );
      })()}

      {reschedule && isHr && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <button type="button" className="absolute inset-0 bg-slate-900/40" aria-label="Close reschedule drawer" onClick={() => { setReschedule(null); setConfirmReschedule(false); }} />
          <aside className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-700">
              <div>
                <p className={detailPage.sectionLabel}>Reschedule interview</p>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{reschedule.candidateName} · {reschedule.stageName}</h2>
              </div>
              <button type="button" className={detailPage.btnGhost} onClick={() => { setReschedule(null); setConfirmReschedule(false); }}>Close</button>
            </div>
            <div className="min-h-0 flex-1 space-y-4 overflow-auto px-5 py-4">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {Number(reschedule.rescheduleCount || 0)} of {MAX_RESCHEDULES_PER_ROUND} reschedules used for this round.
                {Number(reschedule.reschedulesRemaining || 0) > 0
                  ? ` ${reschedule.reschedulesRemaining} remaining.`
                  : ' No reschedules remaining.'}
              </p>
              <label className={detailPage.fieldLabel}>
                New date and time
                <InterviewDateTimePicker
                  value={reschedule.scheduledAt}
                  onChange={(scheduledAt) => setReschedule({ ...reschedule, scheduledAt })}
                  required
                />
              </label>
              <label className={detailPage.fieldLabel}>Duration (minutes)<input type="number" className={`${detailPage.fieldInput} mt-1`} value={reschedule.durationMinutes} onChange={(e) => setReschedule({ ...reschedule, durationMinutes: Number(e.target.value) })} /></label>
              <label className={detailPage.fieldLabel}>
                Mode
                <select className={`${detailPage.fieldSelect} mt-1`} value={reschedule.mode} onChange={(e) => setReschedule({ ...reschedule, mode: e.target.value })}>
                  <option value="online">Online</option>
                  <option value="offline">Offline</option>
                </select>
              </label>
              <label className={detailPage.fieldLabel}>Meeting link<input className={`${detailPage.fieldInput} mt-1`} value={reschedule.meetingLink} onChange={(e) => setReschedule({ ...reschedule, meetingLink: e.target.value })} /></label>
              <label className={detailPage.fieldLabel}>Location / address<input className={`${detailPage.fieldInput} mt-1`} value={reschedule.location} onChange={(e) => setReschedule({ ...reschedule, location: e.target.value })} /></label>
              {confirmReschedule && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-900">
                  Reschedule this interview? The candidate and panel will be notified of the new date and time.
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-700">
              <button type="button" className={detailPage.btnSecondary} onClick={() => { setReschedule(null); setConfirmReschedule(false); }}>Cancel</button>
              {!confirmReschedule ? (
                <button type="button" className={detailPage.btnPrimary} disabled={!reschedule.scheduledAt || Number(reschedule.reschedulesRemaining || 0) <= 0} onClick={() => setConfirmReschedule(true)}>
                  Review reschedule
                </button>
              ) : (
                <button
                  type="button"
                  className={detailPage.btnPrimary}
                  disabled={Number(reschedule.reschedulesRemaining || 0) <= 0}
                  onClick={() => act(
                    () => api.put(`/recruitment/interviews/${reschedule.id}`, {
                      scheduledAt: reschedule.scheduledAt,
                      durationMinutes: reschedule.durationMinutes,
                      mode: reschedule.mode,
                      meetingLink: reschedule.meetingLink,
                      location: reschedule.location,
                      notify: true,
                    }).then(() => undefined),
                    'Interview rescheduled. Candidate and panel have been notified.',
                  ).then((ok) => {
                    if (ok) {
                      setReschedule(null);
                      setConfirmReschedule(false);
                    }
                  })}
                >
                  Confirm reschedule
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {previewResume && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" className="absolute inset-0 bg-slate-900/50" aria-label="Close resume window" onClick={() => setPreviewResume(null)} />
          <section className="relative z-10 flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-700">
              <div>
                <p className={detailPage.sectionLabel}>Resume view</p>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{previewResume.title}</h2>
              </div>
              <div className="flex gap-2">
                <a className={detailPage.btnSecondary} href={resumeHref(previewResume.url)} target="_blank" rel="noreferrer">
                  Open file
                </a>
                <button type="button" className={detailPage.btnGhost} onClick={() => setPreviewResume(null)}>Close</button>
              </div>
            </div>
            <div className="min-h-0 flex-1 bg-slate-100 dark:bg-slate-950">
              <ResumeViewer url={previewResume.url} title={previewResume.title} />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
