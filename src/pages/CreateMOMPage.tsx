import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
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
import MOMFormSidebar from '../components/meeting/MOMFormSidebar';
import MOMProgressRail from '../components/mom/MOMProgressRail';
import MeetingCommandPalette, { type MeetingCommand } from '../components/meeting/MeetingCommandPalette';
import FormSectionCard, { FormSectionSkeleton } from '../components/detail/FormSectionCard';
import DetailStickyHeader from '../components/detail/DetailStickyHeader';
import AuthorLayout from '../components/detail/AuthorLayout';
import { detailPage } from '../components/detail/styles';
import { useAutosave } from '../hooks/useAutosave';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useAuthorKeyboard } from '../hooks/useAuthorKeyboard';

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
  const { projects, selectedProjectId, fetchProjects } = useProjectStore();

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
  const [showCommandPalette, setShowCommandPalette] = useState(false);

  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const formRef = useRef<HTMLFormElement | null>(null);

  const scrollToSection = useCallback((key: string) => {
    sectionRefs.current[key]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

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
    // Meeting create/edit does not go through DocumentsPage, so projects must be
    // loaded here — otherwise the Project dropdown only has the synthetic "all" entry.
    void fetchProjects();
  }, [fetchProjects]);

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
      scrollToSection(sectionId);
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
        onClick: () => scrollToSection('identity'),
      },
      {
        key: 'continuation',
        label: 'Continuation (optional)',
        status: continuation.parentMeetingId ? ('done' as const) : ('pending' as const),
        hint: continuation.parentMeetingId ? 'Linked to previous meeting' : 'Not linked',
        onClick: () => scrollToSection('continuation'),
      },
      {
        key: 'participants',
        label: 'Participants',
        status: requiredAttendeeCount === 0 ? ('warning' as const) : ('done' as const),
        hint:
          requiredAttendeeCount === 0
            ? 'Add at least one required attendee'
            : `${requiredAttendeeCount} required attendee${requiredAttendeeCount > 1 ? 's' : ''}`,
        onClick: () => scrollToSection('participants'),
      },
      {
        key: 'agenda',
        label: 'Discussion Blocks',
        status: blockCount === 0 ? ('warning' as const) : ('done' as const),
        hint: blockCount === 0 ? 'Add at least one block' : `${blockCount} block${blockCount > 1 ? 's' : ''}`,
        onClick: () => scrollToSection('agenda'),
      },
      {
        key: 'summary',
        label: 'Executive Summary',
        status: formData.summary.trim() ? ('done' as const) : ('pending' as const),
        hint: formData.summary.trim() ? 'Provided' : 'Optional',
        onClick: () => scrollToSection('summary'),
      },
      {
        key: 'conclusion',
        label: 'Conclusion',
        status: formData.conclusion.trim() ? ('done' as const) : ('pending' as const),
        hint: formData.conclusion.trim() ? 'Provided' : 'Optional',
        onClick: () => scrollToSection('conclusion'),
      },
    ],
    [errors, requiredAttendeeCount, blockCount, formData.summary, formData.conclusion, continuation.parentMeetingId, scrollToSection]
  );

  const authorCommands = useMemo((): MeetingCommand[] => {
    const sectionCommands: MeetingCommand[] = progressItems.map((item) => ({
      id: `section-${item.key}`,
      label: `Go to: ${item.label}`,
      keywords: `section jump ${item.key} ${item.label}`,
      onSelect: () => item.onClick?.(),
    }));
    return [
      ...sectionCommands,
      {
        id: 'save',
        label: isEditMode ? 'Save draft' : 'Save meeting draft',
        keywords: 'submit save',
        shortcut: 'Ctrl+S',
        onSelect: () => formRef.current?.requestSubmit(),
      },
      {
        id: 'cancel',
        label: 'Cancel and go back',
        keywords: 'exit leave',
        onSelect: () => safeNavigate(-1),
      },
    ];
  }, [progressItems, isEditMode, safeNavigate]);

  useAuthorKeyboard({
    enabled: !loadingDocument,
    onOpenCommandPalette: () => setShowCommandPalette(true),
  });

  // Action item readiness summary (for banner)
  const actionItems = agendaItems.filter((i) => i.category === 'action_item');
  const actionReady = actionItems.filter(
    (i) => i.assignedToId && i.dueDate && i.reportToId && i.title.trim()
  ).length;
  const actionIncomplete = actionItems.length - actionReady;

  const projectName = projects.find((p) => p.id === formData.projectId)?.name;
  const departmentName = departments.find((d) => d.id === formData.departmentId)?.name;

  const fieldClass = (hasError?: boolean) =>
    `${detailPage.fieldInput}${hasError ? ' border-red-300 dark:border-red-700' : ''}`;

  // ---------- Render ----------
  const pageTitle = isEditMode ? 'Edit meeting' : 'Create meeting';
  const breadcrumbProject = projectName;

  const headerActions = (
    <>
      <button
        type="button"
        onClick={() => setShowCommandPalette(true)}
        className={detailPage.btnGhost + ' !px-2.5 !py-1 text-xs hidden sm:inline-flex'}
        title="Command palette (Ctrl+K)"
      >
        ⌘K
      </button>
      <button
        type="button"
        onClick={() => safeNavigate(-1)}
        className={detailPage.btnSecondary}
        disabled={loading}
      >
        Cancel
      </button>
      <button
        form="mom-create-form"
        type="submit"
        disabled={loading || loadingDocument}
        className={detailPage.btnPrimary}
      >
        {loading && (
          <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        )}
        {loading ? (isEditMode ? 'Updating…' : 'Saving…') : isEditMode ? 'Update Draft' : 'Save Draft'}
      </button>
    </>
  );

  const sidebar = (
    <MOMFormSidebar
      progressItems={progressItems}
      saveStatus={saveStatus}
      savedAt={savedAt}
      projectName={projectName}
      departmentName={departmentName}
      meetingDate={formData.meetingDate}
      meetingTime={formData.meetingTime}
      participantCount={requiredAttendeeCount}
      blockCount={blockCount}
      actionItemCount={actionItems.length}
    />
  );

  const mobileProgress = (
    <MOMProgressRail items={progressItems} saveStatus={saveStatus} savedAt={savedAt} />
  );

  return (
    <div className={`min-h-full ${detailPage.bg}`}>
      <DetailStickyHeader
        onBack={() => safeNavigate(-1)}
        breadcrumb={
          <>
            <Link
              to="/meetings"
              className="shrink-0 font-medium transition hover:text-slate-800 dark:hover:text-slate-200"
            >
              Meetings
            </Link>
            {breadcrumbProject && (
              <>
                <span className="shrink-0 text-slate-300 dark:text-slate-600">/</span>
                <span className="truncate" title={breadcrumbProject}>
                  {breadcrumbProject}
                </span>
              </>
            )}
            <span className="shrink-0 text-slate-300 dark:text-slate-600">/</span>
            <span className="truncate font-medium text-slate-800 dark:text-slate-200">{pageTitle}</span>
          </>
        }
        actions={headerActions}
      />

      <form
        id="mom-create-form"
        ref={formRef}
        onSubmit={handleSubmit}
        className="min-h-full"
      >
        <AuthorLayout
          intro={
            <div className="pb-2 pt-2">
              <p className={detailPage.sectionLabel}>Author</p>
              <h1 className={detailPage.title}>{pageTitle}</h1>
              <p className={`mt-1 ${detailPage.subtitle}`}>
                Complete each section before the live session. Use the progress rail or{' '}
                <kbd className="rounded border border-slate-200 px-1 text-[10px] font-normal dark:border-slate-600">
                  Ctrl+K
                </kbd>{' '}
                to jump between sections.
              </p>
            </div>
          }
          mobileSidebar={mobileProgress}
          main={
            loadingDocument ? (
              <>
                <FormSectionSkeleton />
                <FormSectionSkeleton />
                <FormSectionSkeleton />
              </>
            ) : (
              <>
            <FormSectionCard
              title="Meeting Identity"
              subtitle="Project, schedule, and meeting type."
              innerRef={(el) => {
                sectionRefs.current['identity'] = el;
              }}
            >
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className={detailPage.fieldLabel}>
                      Project <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={formData.projectId}
                      onChange={(e) => {
                        setFormData((p) => ({ ...p, projectId: e.target.value }));
                        setTouched((t) => ({ ...t, projectId: true }));
                      }}
                      onBlur={() => setTouched((t) => ({ ...t, projectId: true }))}
                      className={`${detailPage.fieldSelect}${showError('projectId') ? ' border-red-300 dark:border-red-700' : ''}`}
                    >
                      <option value="">Select a project</option>
                      {projects.filter((p) => p.id !== 'all').map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                    {projects.filter((p) => p.id !== 'all').length === 0 && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        No projects available. Create one from the Workspaces sidebar first.
                      </p>
                    )}
                    {showError('projectId') && <p className="mt-1 text-xs text-red-600">{errors.projectId}</p>}
                  </div>
                  <div>
                    <label className={detailPage.fieldLabel}>Department (optional)</label>
                    <select
                      value={formData.departmentId}
                      onChange={(e) => setFormData((p) => ({ ...p, departmentId: e.target.value }))}
                      className={detailPage.fieldSelect}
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
                  <label className={detailPage.fieldLabel}>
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
                    className={`${fieldClass(showError('title'))} disabled:bg-slate-100 disabled:text-slate-500 dark:disabled:bg-slate-800/50`}
                  />
                  {isSeriesInstance && (
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      Series instances get an auto-generated title for consistency.
                    </p>
                  )}
                  {showError('title') && <p className="mt-1 text-xs text-red-600">{errors.title}</p>}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className={detailPage.fieldLabel}>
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
                    <label className={detailPage.fieldLabel}>Meeting Time</label>
                    <input
                      type="time"
                      value={formData.meetingTime}
                      onChange={(e) => setFormData((p) => ({ ...p, meetingTime: e.target.value }))}
                      className={detailPage.fieldInput}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className={detailPage.fieldLabel}>Location</label>
                    <input
                      type="text"
                      value={formData.meetingLocation}
                      onChange={(e) => setFormData((p) => ({ ...p, meetingLocation: e.target.value }))}
                      placeholder="e.g., Conference Room A / Virtual"
                      className={detailPage.fieldInput}
                    />
                  </div>
                  <div>
                    <label className={detailPage.fieldLabel}>Duration (minutes)</label>
                    <input
                      type="number"
                      min={1}
                      value={formData.meetingDuration}
                      onChange={(e) => setFormData((p) => ({ ...p, meetingDuration: e.target.value }))}
                      placeholder="e.g., 60"
                      className={detailPage.fieldInput}
                    />
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4 dark:border-slate-700">
                  <MeetingIdentityFields value={identity} onChange={setIdentity} users={users} />
                </div>
              </div>
            </FormSectionCard>

            <FormSectionCard
              title="Continuation"
              subtitle="Optional — recommended for review / board meetings"
              innerRef={(el) => {
                sectionRefs.current['continuation'] = el;
              }}
            >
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
            </FormSectionCard>

            <FormSectionCard
              title="Participants"
              subtitle="At least one required attendee."
              innerRef={(el) => {
                sectionRefs.current['participants'] = el;
              }}
            >
              <ParticipantRolesInput
                participants={participants}
                onChange={setParticipants}
                users={users}
                requireAtLeastOneRequiredAttendee
                error={showError('participants') ? errors.participants : null}
              />
            </FormSectionCard>

            <FormSectionCard
              title="Discussion Blocks"
              subtitle="Agenda topics and embedded action items."
              right={
                actionItems.length > 0 ? (
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {actionReady} ready · {actionIncomplete} incomplete
                  </span>
                ) : undefined
              }
              innerRef={(el) => {
                sectionRefs.current['agenda'] = el;
              }}
            >
              {showError('agenda') && (
                <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800/40 dark:bg-red-900/20 dark:text-red-300">
                  {errors.agenda}
                </div>
              )}

              {actionItems.length > 0 && actionIncomplete > 0 && (
                <div className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800/40 dark:bg-amber-900/20 dark:text-amber-200">
                  <strong>{actionIncomplete} action item{actionIncomplete > 1 ? 's' : ''}</strong> are missing
                  assignee, due date, or approver — they will not create tasks until completed.
                </div>
              )}

              <DiscussionBlocks items={agendaItems} onItemsChange={setAgendaItems} users={users} />
            </FormSectionCard>

            <FormSectionCard
              title="Executive Summary"
              innerRef={(el) => {
                sectionRefs.current['summary'] = el;
              }}
            >
              <textarea
                rows={4}
                maxLength={2000}
                value={formData.summary}
                onChange={(e) => setFormData((p) => ({ ...p, summary: e.target.value }))}
                placeholder="Brief overview of the meeting…"
                className={detailPage.fieldTextarea}
              />
              <p className="mt-1.5 text-xs text-slate-500">{formData.summary.length}/2000 characters</p>
            </FormSectionCard>

            <FormSectionCard
              title="Conclusion & Next Steps"
              innerRef={(el) => {
                sectionRefs.current['conclusion'] = el;
              }}
            >
              <textarea
                rows={4}
                value={formData.conclusion}
                onChange={(e) => setFormData((p) => ({ ...p, conclusion: e.target.value }))}
                placeholder="Meeting conclusion and next steps…"
                className={detailPage.fieldTextarea}
              />
            </FormSectionCard>

            {isEditMode && documentId && (
              <div>
                <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
                  Live preview — auto-detected risks and decisions update each time you save.
                </p>
                <MeetingIntelligencePanel documentId={documentId} defaultCollapsed />
              </div>
            )}
              </>
            )
          }
          sidebar={sidebar}
        />
      </form>

      <MeetingCommandPalette
        open={showCommandPalette}
        commands={authorCommands}
        onClose={() => setShowCommandPalette(false)}
      />
    </div>
  );
};

export default CreateMOMPage;
