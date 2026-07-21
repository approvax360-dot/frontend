import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { isMeetingsV2Enabled, meetingsHomeRoute, meetingsListRoute } from '../utils/meetingsV2';
import { format } from 'date-fns';
import api from '../services/api';
import { useProjectStore } from '../stores/projectStore';
import ModernCalendar from '../components/shared/ModernCalendar';
import DiscussionBlocks, { AgendaItem } from '../components/mom/DiscussionBlocks';
import MeetingIntelligencePanel from '../components/mom/MeetingIntelligencePanel';
import MeetingIdentityFields, { MeetingIdentityValue } from '../components/mom/MeetingIdentityFields';
import ContinuationFromSection, { ContinuationValue } from '../components/mom/ContinuationFromSection';
import ParticipantRolesInput, { ParticipantRow } from '../components/mom/ParticipantRolesInput';
import MOMProgressRail from '../components/mom/MOMProgressRail';
import { useAutosave } from '../hooks/useAutosave';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';

interface User {
  id: string;
  name: string;
  email: string;
}

interface Department {
  id: string;
  name: string;
  isDiscontinued?: boolean;
}

interface DocumentTypeLite {
  id: string;
  name: string;
  displayName?: string;
}

const parseDateValue = (value: string | null | undefined) => {
  if (!value) return null;
  if (value.match(/^\d{4}-\d{2}-\d{2}$/)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d, 0, 0, 0, 0);
  }
  if (value.includes('T')) {
    const [y, m, d] = value.split('T')[0].split('-').map(Number);
    return new Date(y, m - 1, d, 0, 0, 0, 0);
  }
  const dt = new Date(value);
  if (isNaN(dt.getTime())) return null;
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 0, 0, 0, 0);
};

const CreateMOMPage = () => {
  const navigate = useNavigate();
  const { id: documentId } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const isEditMode = !!documentId;
  const { projects, selectedProjectId } = useProjectStore();

  const [loading, setLoading] = useState(false);
  const [loadingDocument, setLoadingDocument] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [documentTypes, setDocumentTypes] = useState<DocumentTypeLite[]>([]);

  const [formData, setFormData] = useState({
    projectId: selectedProjectId && selectedProjectId !== 'all' ? selectedProjectId : '',
    documentTypeId: '',
    departmentId: '',
    title: '',
    meetingDate: '',
    meetingTime: '',
    meetingLocation: '',
    meetingDuration: '',
    summary: '',
    notes: '',
    conclusion: '',
  });

  const [identity, setIdentity] = useState<MeetingIdentityValue>({});
  const [continuation, setContinuation] = useState<ContinuationValue>({});
  const [participants, setParticipants] = useState<ParticipantRow[]>([]);
  const [agendaItems, setAgendaItems] = useState<AgendaItem[]>([]);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [dirty, setDirty] = useState(false);

  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // ---------- Prefill from "Create from series" (ghost projection confirm) ----------
  const prefilledRef = useRef(false);
  useEffect(() => {
    if (prefilledRef.current || isEditMode) return;
    const parentMeetingId = searchParams.get('parentMeetingId');
    if (!parentMeetingId) return;
    prefilledRef.current = true;
    setContinuation((prev) => ({
      ...prev,
      parentMeetingId,
      continuationType: prev.continuationType || 'periodic_review',
    }));
    const projectId = searchParams.get('projectId');
    const date = searchParams.get('date');
    setFormData((prev) => ({
      ...prev,
      projectId: projectId || prev.projectId,
      meetingDate: date ? date.split('T')[0] : prev.meetingDate,
    }));
  }, [isEditMode, searchParams]);

  // Series instances get an auto-generated, locked title ("{base} #{n} — {date}")
  // so naming stays consistent across the series. Backend is the source of truth.
  const isSeriesInstance = !isEditMode && !!continuation.parentMeetingId;

  // ---------- Boot data ----------
  useEffect(() => {
    (async () => {
      try {
        const [usersRes, typesRes, deptsRes] = await Promise.all([
          api.get('/users'),
          api.get('/documents/types'),
          api.get('/departments'),
        ]);
        setUsers((usersRes.data || []).filter((u: any) => u.active !== false));
        setDocumentTypes(typesRes.data || []);
        setDepartments(deptsRes.data || []);
        if (!isEditMode) {
          const momType = (typesRes.data || []).find((t: any) => t.name === 'MOM');
          if (momType) setFormData((prev) => ({ ...prev, documentTypeId: momType.id }));
        }
      } catch {
        const fallbackType = { id: 'mom', name: 'MOM', displayName: 'Minutes of Meeting' };
        setDocumentTypes([fallbackType]);
        if (!isEditMode) {
          setFormData((prev) => ({ ...prev, documentTypeId: prev.documentTypeId || fallbackType.id }));
        }
      }
    })();
  }, [isEditMode]);

  // ---------- Load existing document for edit ----------
  useEffect(() => {
    if (!isEditMode || !documentId) return;
    let cancelled = false;
    (async () => {
      setLoadingDocument(true);
      try {
        const res = await api.get(`/documents/${documentId}`);
        if (cancelled) return;
        const doc = res.data;

        const canEdit =
          doc.status === 'draft' ||
          doc.status === 'changes_requested' ||
          (doc.status === 'submitted' &&
            doc.approvers &&
            doc.approvers.length > 0 &&
            !doc.approvers.every((a: any) => a.status === 'approved'));
        if (!canEdit) {
          alert('This document cannot be edited. It may already be fully approved.');
          navigate(meetingsHomeRoute());
          return;
        }

        setFormData({
          projectId: doc.projectId || '',
          documentTypeId: doc.documentTypeId || '',
          departmentId: doc.departmentId || '',
          title: doc.title || '',
          meetingDate: doc.meetingDate
            ? typeof doc.meetingDate === 'string'
              ? doc.meetingDate.includes('T')
                ? doc.meetingDate.split('T')[0]
                : doc.meetingDate
              : ''
            : '',
          meetingTime: doc.meetingTime || '',
          meetingLocation: doc.meetingLocation || '',
          meetingDuration: doc.meetingDuration || '',
          summary: doc.summary || '',
          notes: doc.notes || '',
          conclusion: doc.conclusion || '',
        });

        setIdentity({
          meetingType: doc.meetingType || undefined,
          meetingPriority: doc.meetingPriority || undefined,
          confidentiality: doc.confidentiality || undefined,
          chairUserId: doc.chairUserId || undefined,
          recurrenceType: doc.recurrenceType || undefined,
          recurrenceRule: doc.recurrenceRule || undefined,
          nextMeetingDate: doc.nextMeetingDate
            ? typeof doc.nextMeetingDate === 'string'
              ? doc.nextMeetingDate.includes('T')
                ? doc.nextMeetingDate.split('T')[0]
                : doc.nextMeetingDate
              : ''
            : undefined,
        });

        setContinuation({
          parentMeetingId: doc.parentMeetingId || undefined,
          continuationType: doc.continuationType || undefined,
          carryForwardItems: [], // do not re-import on edit; only on create
        });

        if (Array.isArray(doc.participants)) {
          setParticipants(
            doc.participants.map((p: any) => {
              // backward-compat: legacy 'attendee' maps to 'required_attendee'
              const role = (p.role === 'attendee' ? 'required_attendee' : p.role) as ParticipantRow['role'];
              return {
                userId: p.userId || undefined,
                role: ['required_attendee', 'decision_maker', 'contributor', 'cc'].includes(role) ? role : 'required_attendee',
                name: p.name || undefined,
                email: p.email || undefined,
              };
            })
          );
        }

        if (Array.isArray(doc.agendaItems)) {
          setAgendaItems(
            doc.agendaItems.map((item: any) => ({
              id: item.id,
              itemNumber: item.itemNumber || 0,
              displayNumber: item.displayNumber || String(item.itemNumber || ''),
              title: item.title || '',
              description: item.description || '',
              category: (item.category as any) || 'discussion',
              parentAgendaItemId: item.parentAgendaItemId || undefined,
              parentItemNumber:
                item.parentAgendaItem?.displayNumber || item.parentAgendaItem?.itemNumber || undefined,
              assignedToId: item.assignedToId || undefined,
              reportToId: item.reportToId || undefined,
              dueDate: item.dueDate
                ? typeof item.dueDate === 'string'
                  ? item.dueDate.includes('T')
                    ? item.dueDate.split('T')[0]
                    : item.dueDate
                  : undefined
                : undefined,
              priority: item.priority || undefined,
              decision: item.decision || undefined,
              decisionMakerId: item.decisionMakerId || undefined,
              decisionDate: item.decisionDate
                ? typeof item.decisionDate === 'string'
                  ? item.decisionDate.includes('T')
                    ? item.decisionDate.split('T')[0]
                    : item.decisionDate
                  : undefined
                : undefined,
              followUpRequired: item.followUpRequired || false,
              followUpDate: item.followUpDate || undefined,
              taskId: item.taskId || undefined,
              isCarriedForward: item.isCarriedForward || false,
              carriedFromAgendaItemId: item.carriedFromAgendaItemId || undefined,
              carriedFromDocumentId: item.carriedFromDocumentId || undefined,
            }))
          );
        }
      } catch {
        alert('Failed to load document.');
        navigate('/documents');
      } finally {
        if (!cancelled) setLoadingDocument(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isEditMode, documentId, navigate]);

  // ---------- Validation ----------
  const requiredAttendeeCount = participants.filter((p) => p.role === 'required_attendee').length;
  const blockCount = agendaItems.filter((i) => !i.parentAgendaItemId && i.category !== 'action_item').length;

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (!formData.projectId) e.projectId = 'Project is required.';
    if (!formData.title.trim() && !isSeriesInstance) e.title = 'Meeting title is required.';
    if (!formData.meetingDate) e.meetingDate = 'Meeting date is required.';
    if (requiredAttendeeCount === 0) e.participants = 'Add at least one required attendee.';
    if (blockCount === 0) e.agenda = 'Add at least one discussion block.';
    return e;
  }, [formData, requiredAttendeeCount, blockCount, isSeriesInstance]);

  const showError = (key: string) => (submitAttempted || touched[key]) && !!errors[key];

  // ---------- Autosave ----------
  const autosavePayload = useMemo(
    () => ({
      formData,
      identity,
      continuation,
      participants,
      agendaItems,
    }),
    [formData, identity, continuation, participants, agendaItems]
  );

  useEffect(() => {
    setDirty(true);
  }, [autosavePayload]);

  const storageKey = isEditMode ? `mom:edit:${documentId}` : 'mom:create:draft';

  const { clearBackup, restoreFromBackup } = useAutosave({
    storageKey,
    value: autosavePayload,
    enabled: !loadingDocument,
    debounceMs: 1500,
    onStatusChange: (s, at) => {
      setSaveStatus(s);
      setSavedAt(at);
    },
  });

  // Restore from backup once on create-mode mount, if user has a stale draft.
  const restoredRef = useRef(false);
  useEffect(() => {
    if (restoredRef.current) return;
    if (isEditMode || loadingDocument) return;
    const cached = restoreFromBackup();
    if (cached && (cached.formData?.title || (cached.agendaItems || []).length > 0)) {
      const ok = window.confirm('Restore your previously unsaved MOM draft?');
      if (ok) {
        setFormData(cached.formData || formData);
        setIdentity(cached.identity || {});
        setContinuation(cached.continuation || {});
        setParticipants(cached.participants || []);
        setAgendaItems(cached.agendaItems || []);
      } else {
        clearBackup();
      }
    }
    restoredRef.current = true;
  }, [isEditMode, loadingDocument, restoreFromBackup, clearBackup, formData]);

  const { safeNavigate } = useUnsavedChangesGuard({ when: dirty && !loading });

  // ---------- Submit ----------
  const buildPayload = () => ({
    projectId: formData.projectId,
    documentTypeId: formData.documentTypeId,
    departmentId: formData.departmentId || undefined,
    title: formData.title,
    meetingDate: formData.meetingDate || undefined,
    meetingTime: formData.meetingTime || undefined,
    meetingLocation: formData.meetingLocation || undefined,
    meetingDuration: formData.meetingDuration || undefined,
    summary: formData.summary || undefined,
    notes: formData.notes || undefined,
    conclusion: formData.conclusion || undefined,
    // Phase 1 identity
    meetingType: identity.meetingType || undefined,
    meetingPriority: identity.meetingPriority || undefined,
    confidentiality: identity.confidentiality || undefined,
    chairUserId: identity.chairUserId || undefined,
    recurrenceType: identity.recurrenceType || undefined,
    recurrenceRule: identity.recurrenceRule || undefined,
    nextMeetingDate: identity.nextMeetingDate || undefined,
    // Continuation
    parentMeetingId: continuation.parentMeetingId || undefined,
    continuationType: continuation.continuationType || undefined,
    carryForwardItems: !isEditMode ? continuation.carryForwardItems || [] : undefined,
    // Participants — keep backward compat by translating required_attendee -> attendee for backend
    participants: participants.map((p) => ({
      userId: p.userId,
      role: p.role === 'required_attendee' ? 'attendee' : p.role,
      name: p.name,
      email: p.email,
    })),
    // Agenda items — keep existing wire format
    agendaItems: agendaItems.map((it) => ({
      title: it.title,
      description: it.description,
      category: it.category,
      parentItemNumber: it.parentItemNumber || undefined,
      assignedToId: it.assignedToId || undefined,
      reportToId: it.reportToId || undefined,
      dueDate: it.dueDate || undefined,
      status: 'open',
      priority: it.priority || undefined,
      decision: it.decision || undefined,
      decisionMakerId: it.decisionMakerId || undefined,
      decisionDate: it.decisionDate || undefined,
      followUpRequired: it.followUpRequired,
      followUpDate: it.followUpDate || undefined,
    })),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    if (Object.keys(errors).length > 0) {
      // scroll to first errored section
      const firstKey = Object.keys(errors)[0];
      const map: Record<string, string> = {
        projectId: 'identity',
        title: 'identity',
        meetingDate: 'identity',
        participants: 'participants',
        agenda: 'agenda',
      };
      const sectionId = map[firstKey] || 'identity';
      sectionRefs.current[sectionId]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    setLoading(true);
    try {
      const payload = buildPayload();
      let documentTypeId = payload.documentTypeId;
      if (!documentTypeId && documentTypes.length > 0) {
        const momType = documentTypes.find((t) => t.name === 'MOM');
        if (momType) documentTypeId = momType.id;
      }
      if (!documentTypeId) {
        alert('MOM document type not found. Please contact administrator.');
        setLoading(false);
        return;
      }
      const finalPayload = { ...payload, documentTypeId };

      if (isEditMode && documentId) {
        await api.put(`/documents/${documentId}`, finalPayload);
      } else {
        await api.post('/documents', finalPayload);
      }
      clearBackup();
      setDirty(false);
      if (isMeetingsV2Enabled()) {
        navigate(meetingsListRoute());
      } else {
        navigate(`/documents?projectId=${formData.projectId}&typeId=${documentTypeId}`);
      }
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Failed to save MOM. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ---------- Progress rail items ----------
  const progressItems = useMemo(
    () => [
      {
        key: 'identity',
        label: 'Meeting Identity',
        status: errors.projectId || errors.title || errors.meetingDate ? ('warning' as const) : ('done' as const),
        hint:
          errors.projectId || errors.title || errors.meetingDate
            ? 'Project, title, and date required'
            : 'All set',
        onClick: () => sectionRefs.current['identity']?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      },
      {
        key: 'continuation',
        label: 'Continuation (optional)',
        status: continuation.parentMeetingId ? ('done' as const) : ('pending' as const),
        hint: continuation.parentMeetingId ? 'Linked to previous meeting' : 'Not linked',
        onClick: () => sectionRefs.current['continuation']?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      },
      {
        key: 'participants',
        label: 'Participants',
        status: requiredAttendeeCount === 0 ? ('warning' as const) : ('done' as const),
        hint:
          requiredAttendeeCount === 0
            ? 'Add at least one required attendee'
            : `${requiredAttendeeCount} required attendee${requiredAttendeeCount > 1 ? 's' : ''}`,
        onClick: () => sectionRefs.current['participants']?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      },
      {
        key: 'agenda',
        label: 'Discussion Blocks',
        status: blockCount === 0 ? ('warning' as const) : ('done' as const),
        hint: blockCount === 0 ? 'Add at least one block' : `${blockCount} block${blockCount > 1 ? 's' : ''}`,
        onClick: () => sectionRefs.current['agenda']?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      },
      {
        key: 'summary',
        label: 'Executive Summary',
        status: formData.summary.trim() ? ('done' as const) : ('pending' as const),
        hint: formData.summary.trim() ? 'Provided' : 'Optional',
        onClick: () => sectionRefs.current['summary']?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      },
      {
        key: 'conclusion',
        label: 'Conclusion',
        status: formData.conclusion.trim() ? ('done' as const) : ('pending' as const),
        hint: formData.conclusion.trim() ? 'Provided' : 'Optional',
        onClick: () => sectionRefs.current['conclusion']?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      },
    ],
    [errors, requiredAttendeeCount, blockCount, formData.summary, formData.conclusion, continuation.parentMeetingId]
  );

  // Action item readiness summary (for banner)
  const actionItems = agendaItems.filter((i) => i.category === 'action_item');
  const actionReady = actionItems.filter(
    (i) => i.assignedToId && i.dueDate && i.reportToId && i.title.trim()
  ).length;
  const actionIncomplete = actionItems.length - actionReady;

  // ---------- Render ----------
  if (loadingDocument) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="text-slate-600 dark:text-slate-300">Loading document…</div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-sm dark:border-slate-800/80 dark:bg-slate-900/95">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
              {isEditMode ? 'Edit MOM' : 'Create MOM'}
            </p>
            <h1 className="mt-0.5 text-xl font-semibold text-slate-900 dark:text-slate-100">
              {formData.title || 'Minutes of Meeting'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => safeNavigate(-1)}
              className="inline-flex items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              form="mom-create-form"
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && (
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              )}
              {loading ? (isEditMode ? 'Updating…' : 'Saving…') : isEditMode ? 'Update Draft' : 'Save Draft'}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* Main form */}
          <form id="mom-create-form" onSubmit={handleSubmit} className="space-y-6">
            {/* SECTION: Identity */}
            <div
              ref={(el) => (sectionRefs.current['identity'] = el)}
              className="rounded-2xl border border-slate-200/60 bg-white/95 p-6 shadow-sm dark:border-slate-700/60 dark:bg-slate-800/60"
            >
              <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">Meeting Identity</h2>

              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Project <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={formData.projectId}
                      onChange={(e) => {
                        setFormData((p) => ({ ...p, projectId: e.target.value }));
                        setTouched((t) => ({ ...t, projectId: true }));
                      }}
                      onBlur={() => setTouched((t) => ({ ...t, projectId: true }))}
                      className={`w-full rounded-md border px-3 py-2 text-sm ${
                        showError('projectId') ? 'border-red-300' : 'border-slate-300 dark:border-slate-600'
                      } bg-white text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:bg-slate-800 dark:text-slate-100`}
                    >
                      <option value="">Select a project</option>
                      {projects.filter((p) => p.id !== 'all').map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                    {showError('projectId') && <p className="mt-1 text-xs text-red-600">{errors.projectId}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Department (optional)
                    </label>
                    <select
                      value={formData.departmentId}
                      onChange={(e) => setFormData((p) => ({ ...p, departmentId: e.target.value }))}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value="">No department</option>
                      {departments
                        .filter((d) => !d.isDiscontinued)
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Meeting Title {!isSeriesInstance && <span className="text-red-500">*</span>}
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    disabled={isSeriesInstance}
                    onChange={(e) => {
                      setFormData((p) => ({ ...p, title: e.target.value }));
                      setTouched((t) => ({ ...t, title: true }));
                    }}
                    onBlur={() => setTouched((t) => ({ ...t, title: true }))}
                    placeholder={
                      isSeriesInstance
                        ? 'Auto-generated for series consistency'
                        : 'e.g., HVAC site review – Block A'
                    }
                    className={`w-full rounded-md border px-3 py-2 text-sm ${
                      showError('title') ? 'border-red-300' : 'border-slate-300 dark:border-slate-600'
                    } bg-white text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:bg-slate-100 disabled:text-slate-500 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800/50`}
                  />
                  {isSeriesInstance && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      This meeting continues a series — the title will be generated automatically as
                      “Series name #n — date” to keep naming consistent.
                    </p>
                  )}
                  {showError('title') && <p className="mt-1 text-xs text-red-600">{errors.title}</p>}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Meeting Date <span className="text-red-500">*</span>
                    </label>
                    <ModernCalendar
                      value={parseDateValue(formData.meetingDate)}
                      onChange={(d) => {
                        setFormData((p) => ({ ...p, meetingDate: d ? format(d, 'yyyy-MM-dd') : '' }));
                        setTouched((t) => ({ ...t, meetingDate: true }));
                      }}
                    />
                    {showError('meetingDate') && <p className="mt-1 text-xs text-red-600">{errors.meetingDate}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Meeting Time
                    </label>
                    <input
                      type="time"
                      value={formData.meetingTime}
                      onChange={(e) => setFormData((p) => ({ ...p, meetingTime: e.target.value }))}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Location</label>
                    <input
                      type="text"
                      value={formData.meetingLocation}
                      onChange={(e) => setFormData((p) => ({ ...p, meetingLocation: e.target.value }))}
                      placeholder="e.g., Conference Room A / Virtual"
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Duration (minutes)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={formData.meetingDuration}
                      onChange={(e) => setFormData((p) => ({ ...p, meetingDuration: e.target.value }))}
                      placeholder="e.g., 60"
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>

                {/* Identity extras */}
                <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
                  <MeetingIdentityFields value={identity} onChange={setIdentity} users={users} />
                </div>
              </div>
            </div>

            {/* SECTION: Continuation From Previous Meeting */}
            <div
              ref={(el) => (sectionRefs.current['continuation'] = el)}
              className="rounded-2xl border border-slate-200/60 bg-white/95 p-6 shadow-sm dark:border-slate-700/60 dark:bg-slate-800/60"
            >
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Continuation</h2>
                <span className="text-xs text-slate-400">
                  Optional — recommended for review / board meetings
                </span>
              </div>
              <ContinuationFromSection
                value={continuation}
                onChange={setContinuation}
                projectId={formData.projectId}
                documentTypeId={formData.documentTypeId}
                excludeDocumentId={isEditMode ? documentId : undefined}
                disabled={
                  !formData.projectId ||
                  formData.projectId === 'all' ||
                  !formData.documentTypeId
                }
              />
              {isEditMode && (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Carry-forward selection only applies on initial create.
                </p>
              )}
            </div>

            {/* SECTION: Participants */}
            <div
              ref={(el) => (sectionRefs.current['participants'] = el)}
              className="rounded-2xl border border-slate-200/60 bg-white/95 p-6 shadow-sm dark:border-slate-700/60 dark:bg-slate-800/60"
            >
              <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
                Participants <span className="text-red-500">*</span>
              </h2>
              <ParticipantRolesInput
                participants={participants}
                onChange={setParticipants}
                users={users}
                requireAtLeastOneRequiredAttendee
                error={showError('participants') ? errors.participants : null}
              />
            </div>

            {/* SECTION: Discussion Blocks */}
            <div
              ref={(el) => (sectionRefs.current['agenda'] = el)}
              className="rounded-2xl border border-slate-200/60 bg-white/95 p-6 shadow-sm dark:border-slate-700/60 dark:bg-slate-800/60"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Discussion Blocks <span className="text-red-500">*</span>
                </h2>
                {actionItems.length > 0 && (
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Action items: {actionReady} ready · {actionIncomplete} incomplete
                  </span>
                )}
              </div>

              {showError('agenda') && (
                <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800/40 dark:bg-red-900/20 dark:text-red-300">
                  {errors.agenda}
                </div>
              )}

              {actionItems.length > 0 && actionIncomplete > 0 && (
                <div className="mb-3 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800/40 dark:bg-amber-900/20 dark:text-amber-200">
                  <svg className="mt-0.5 h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  <span>
                    <strong>{actionIncomplete} action item{actionIncomplete > 1 ? 's' : ''}</strong> are missing
                    assignee, due date, or approver — they will not create tasks until completed.
                  </span>
                </div>
              )}

              <DiscussionBlocks items={agendaItems} onItemsChange={setAgendaItems} users={users} />
            </div>

            {/* SECTION: Executive Summary */}
            <div
              ref={(el) => (sectionRefs.current['summary'] = el)}
              className="rounded-2xl border border-slate-200/60 bg-white/95 p-6 shadow-sm dark:border-slate-700/60 dark:bg-slate-800/60"
            >
              <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">Executive Summary</h2>
              <textarea
                rows={4}
                maxLength={2000}
                value={formData.summary}
                onChange={(e) => setFormData((p) => ({ ...p, summary: e.target.value }))}
                placeholder="Brief overview of the meeting…"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              />
              <p className="mt-1 text-xs text-slate-500">{formData.summary.length}/2000 characters</p>
            </div>

            {/* SECTION: Conclusion */}
            <div
              ref={(el) => (sectionRefs.current['conclusion'] = el)}
              className="rounded-2xl border border-slate-200/60 bg-white/95 p-6 shadow-sm dark:border-slate-700/60 dark:bg-slate-800/60"
            >
              <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">Conclusion & Next Steps</h2>
              <textarea
                rows={4}
                value={formData.conclusion}
                onChange={(e) => setFormData((p) => ({ ...p, conclusion: e.target.value }))}
                placeholder="Meeting conclusion and next steps…"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            {/* SECTION: Live Intelligence preview (edit mode only — needs a saved document id) */}
            {isEditMode && documentId && (
              <div>
                <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
                  Live preview — auto-detected risks and decisions update each time you save. Fix flagged items before
                  submitting for approval.
                </p>
                <MeetingIntelligencePanel documentId={documentId} defaultCollapsed />
              </div>
            )}
          </form>

          {/* Sticky progress rail */}
          <aside className="hidden lg:block">
            <div className="sticky top-24">
              <MOMProgressRail items={progressItems} saveStatus={saveStatus} savedAt={savedAt} />
              <p className="mt-3 px-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                Tasks are created automatically after the first approver approves. Action items missing assignee, due
                date, or approver will be skipped with a clear reason.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default CreateMOMPage;
