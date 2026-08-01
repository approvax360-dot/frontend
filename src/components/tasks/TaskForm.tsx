import { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import api from '../../services/api';
import { type TaskFlag } from '../../types/task';
import { useProjectStore } from '../../stores/projectStore';
import ModernCalendar from '../shared/ModernCalendar';
import SearchableUserSelect from '../SearchableUserSelect';
import SearchableSelect from '../SearchableSelect';
import PriorityFlagDropdown from '../PriorityFlagDropdown';
import SectionLabel from '../detail/SectionLabel';
import ChecklistCard from '../ChecklistCard';
import { detailPage } from '../detail/styles';

// Interfaces (These might be moved to a types file later)
interface User {
  id: string;
  name: string;
  email: string;
  departmentId?: string | null;
}

interface Department {
  id: string;
  name: string;
}

interface ManualApprover {
  id: string;
  approverUserId: string;
  levelOrder: number;
}

type RecurrenceType = 'none' | 'daily' | 'weekly' | 'monthly';
type RecurrenceEnds = 'never' | 'on_date' | 'after';

export interface TaskFormData {
  title: string;
  description: string;
  assigneeId: string;
  departmentId: string;
  amount: string;
  startDate: Date | null;
  dueDate: Date | null;
  approvalType: string;
  approvalTemplateId: string;
  priorityFlag: string;
  priorityNotes: string;
  projectId: string;
  folderId: string;
}

export interface TaskFormSnapshot {
  formData: TaskFormData;
  recurrenceType: RecurrenceType;
  reminderType: 'none' | 'daily' | 'weekly' | 'monthly';
  manualApproversCount: number;
  checklistCount: number;
  attachmentCount: number;
  submitAttempted: boolean;
  loadingData: boolean;
  users: User[];
  departments: Department[];
  projects: Array<{ id: string; name: string; color?: string; isArchived?: boolean }>;
  folders: Array<{ id: string; name: string; projectId: string; color?: string }>;
}

export interface TaskFormDraft {
  formData: TaskFormData & {
    startDate?: string | Date | null;
    dueDate?: string | Date | null;
  };
  recurrence: {
    type: RecurrenceType;
    interval: number;
    weekdays: string[];
    monthlyDay: number;
    ends: RecurrenceEnds;
    endDate: string | null;
    occurrences: number;
    durationDays?: number;
  };
  reminder: {
    type: 'none' | 'daily' | 'weekly' | 'monthly';
    frequency: number;
    weekdays: string[];
    monthlyDay: number;
    startDate: string | null;
    endDate: string | null;
  };
  initialComment: string;
  checklistItems: Array<{ title: string; assigneeId: string }>;
  manualApprovers?: ManualApprover[];
}

interface TaskFormProps {
  mode?: 'create' | 'edit';
  formId?: string;
  taskId?: string;
  initialData?: Partial<TaskFormData>;
  restoredDraft?: TaskFormDraft | null;
  approvalWorkflowLocked?: boolean;
  approvalLockHint?: string;
  checklistCountOverride?: number;
  onSubmit: (
    payload: any,
    files: File[],
    initialComment: string,
    checklistItems: Array<{ title: string; assigneeId: string }>,
  ) => Promise<void>;
  isSubmitting: boolean;
  submitAttempted?: boolean;
  sectionRefs?: React.MutableRefObject<Record<string, HTMLDivElement | null>>;
  onSnapshotChange?: (snapshot: TaskFormSnapshot) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

const WEEKDAYS = [
    { value: 'MO', label: 'Mon' },
    { value: 'TU', label: 'Tue' },
    { value: 'WE', label: 'Wed' },
    { value: 'TH', label: 'Thu' },
    { value: 'FR', label: 'Fri' },
    { value: 'SA', label: 'Sat' },
    { value: 'SU', label: 'Sun' },
];

const parseDraftDate = (value: string | null | undefined): Date | null => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

// Field labels match Task Detail's MetaCell: 11px uppercase, thin.
const FieldLabel = ({
  htmlFor,
  required,
  children,
}: {
  htmlFor?: string;
  required?: boolean;
  children: React.ReactNode;
}) => (
  <label htmlFor={htmlFor} className={detailPage.fieldLabel}>
    {children}
    {required && <span className="ml-0.5 text-red-500">*</span>}
  </label>
);

const SectionDivider = () => <div className="border-t border-slate-100 dark:border-slate-800" />;

const Disclosure = ({
  label,
  open,
  onToggle,
  innerRef,
  children,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  innerRef?: (el: HTMLDivElement | null) => void;
  children: React.ReactNode;
}) => (
  <div ref={innerRef} className="scroll-mt-28 pt-5">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="mb-3 flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-widest text-slate-400 transition hover:text-slate-600 dark:hover:text-slate-300"
    >
      <span>{label}</span>
      <svg
        className={`h-3.5 w-3.5 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
      </svg>
    </button>
    {open && children}
  </div>
);

export const TaskForm: React.FC<TaskFormProps> = ({
  mode = 'create',
  formId,
  taskId,
  initialData,
  restoredDraft,
  approvalWorkflowLocked = false,
  approvalLockHint,
  checklistCountOverride,
  onSubmit,
  isSubmitting,
  submitAttempted = false,
  sectionRefs,
  onSnapshotChange,
  onDirtyChange,
}) => {
  const isEdit = mode === 'edit';
    const { selectedProjectId, selectedFolderId } = useProjectStore();
    const [users, setUsers] = useState<User[]>([]);
    const [departments, setDepartments] = useState<Department[]>([]);
    const [projects, setProjects] = useState<Array<{ id: string; name: string; color?: string; isArchived?: boolean }>>([]);
    const [folders, setFolders] = useState<Array<{ id: string; name: string; projectId: string; color?: string }>>([]);
    const [approvalTemplates, setApprovalTemplates] = useState<Array<{ id: string; name: string; isActive: boolean; stages?: Array<{ levelOrder: number; approverType: string; approverValue: string }> }>>([]);
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
    const [manualApprovers, setManualApprovers] = useState<ManualApprover[]>(
      restoredDraft?.manualApprovers ?? [],
    );
    const [attachmentsError, setAttachmentsError] = useState<string | null>(null);
    const [newChecklistTitle, setNewChecklistTitle] = useState('');
    const [newChecklistAssigneeId, setNewChecklistAssigneeId] = useState('');
    const [checklistAddRowOpen, setChecklistAddRowOpen] = useState(false);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [editingTitle, setEditingTitle] = useState('');

    const [liveChecklistCount, setLiveChecklistCount] = useState(checklistCountOverride ?? 0);

    useEffect(() => {
      setLiveChecklistCount(checklistCountOverride ?? 0);
    }, [checklistCountOverride]);

    const [loadingData, setLoadingData] = useState(!restoredDraft);

    const refreshEditChecklistCount = useCallback(async () => {
      if (!taskId) return;
      try {
        const res = await api.get(`/tasks/${taskId}/checklist`);
        setLiveChecklistCount((res.data || []).length);
      } catch {
        /* ignore */
      }
    }, [taskId]);

    const [formData, setFormData] = useState<TaskFormData>({
        title: restoredDraft?.formData.title ?? '',
        description: restoredDraft?.formData.description ?? '',
        assigneeId: restoredDraft?.formData.assigneeId ?? '',
        departmentId: restoredDraft?.formData.departmentId ?? '',
        amount: restoredDraft?.formData.amount ?? '',
        startDate: parseDraftDate(restoredDraft?.formData.startDate as unknown as string) ?? new Date(),
        dueDate: parseDraftDate(restoredDraft?.formData.dueDate as unknown as string) ?? null,
        approvalType: restoredDraft?.formData.approvalType ?? '360',
        approvalTemplateId: restoredDraft?.formData.approvalTemplateId ?? '',
        priorityFlag: restoredDraft?.formData.priorityFlag ?? 'NONE',
        priorityNotes: restoredDraft?.formData.priorityNotes ?? '',
        projectId: restoredDraft?.formData.projectId ?? '',
        folderId: restoredDraft?.formData.folderId ?? '',
        ...initialData,
      });
    
      const [recurrence, setRecurrence] = useState({
        type: (restoredDraft?.recurrence.type ?? 'none') as RecurrenceType,
        interval: restoredDraft?.recurrence.interval ?? 1,
        weekdays: restoredDraft?.recurrence.weekdays ?? ([] as string[]),
        monthlyDay: restoredDraft?.recurrence.monthlyDay ?? 1,
        ends: (restoredDraft?.recurrence.ends ?? 'never') as RecurrenceEnds,
        endDate: parseDraftDate(restoredDraft?.recurrence.endDate),
        occurrences: restoredDraft?.recurrence.occurrences ?? 10,
        durationDays: restoredDraft?.recurrence.durationDays,
      });

      const [reminder, setReminder] = useState({
        type: (restoredDraft?.reminder.type ?? 'none') as 'none' | 'daily' | 'weekly' | 'monthly',
        frequency: restoredDraft?.reminder.frequency ?? 1,
        weekdays: restoredDraft?.reminder.weekdays ?? ([] as string[]),
        monthlyDay: restoredDraft?.reminder.monthlyDay ?? 1,
        startDate: parseDraftDate(restoredDraft?.reminder.startDate),
        endDate: parseDraftDate(restoredDraft?.reminder.endDate),
      });

      const [initialComment, setInitialComment] = useState(restoredDraft?.initialComment ?? '');
      const [checklistItems, setChecklistItems] = useState<Array<{ title: string; assigneeId: string }>>(
        restoredDraft?.checklistItems ?? [],
      );

      // Refs for click-outside detection
      const recurrenceRef = useRef<HTMLDivElement>(null);
      const reminderRef = useRef<HTMLDivElement>(null);

      const [schedulingOpen, setSchedulingOpen] = useState(
        (restoredDraft?.recurrence.type ?? 'none') !== 'none' ||
          (restoredDraft?.reminder.type ?? 'none') !== 'none',
      );
      const [approvalOpen, setApprovalOpen] = useState(false);
      const [executionOpen, setExecutionOpen] = useState(
        Boolean(restoredDraft?.initialComment?.trim()),
      );

      // A collapsed section must never hide a blocking validation error.
      const recurrenceNeedsDuration =
        (recurrence.type === 'weekly' || recurrence.type === 'monthly') && !recurrence.durationDays;
      useEffect(() => {
        if (submitAttempted && recurrenceNeedsDuration) setSchedulingOpen(true);
      }, [submitAttempted, recurrenceNeedsDuration]);

      useEffect(() => {
        if (!submitAttempted) return;
        if (formData.approvalType === 'specific' && !manualApprovers.some((a) => a.approverUserId)) {
          setApprovalOpen(true);
        }
        if (formData.approvalType === 'predefined' && !formData.approvalTemplateId) {
          setApprovalOpen(true);
        }
      }, [submitAttempted, formData.approvalType, formData.approvalTemplateId, manualApprovers]);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [usersRes, deptsRes, projectsRes, templatesRes, orgRes] = await Promise.all([
                    api.get('/users'),
                    api.get('/departments'),
                    api.get('/projects'),
                    api.get('/admin/templates').catch(() => ({ data: [] })), // Optional, may fail if not admin
                    api.get('/organizations/current').catch(() => ({ data: null })), // Optional, may not exist
                ]);
                setUsers(usersRes.data);
                setDepartments(deptsRes.data);
                setProjects(projectsRes.data || []);
                // Filter to only active templates
                const activeTemplates = (templatesRes.data || []).filter((t: any) => t.isActive);
                setApprovalTemplates(activeTemplates);
                
                // Set default approval type from organization if available
                if (
                  !isEdit &&
                  orgRes.data?.defaultApprovalType &&
                  !initialData?.approvalType &&
                  !restoredDraft?.formData.approvalType
                ) {
                    setFormData(prev => ({
                        ...prev,
                        approvalType: orgRes.data.defaultApprovalType,
                    }));
                }
            } catch (error) {
                console.error('Failed to load users/departments/projects', error);
                alert('Failed to load data. Please refresh.');
            } finally {
                setLoadingData(false);
            }
        };
        fetchData();
    }, []);

    const sectionRef = useCallback(
      (key: string) => (el: HTMLDivElement | null) => {
        if (sectionRefs) sectionRefs.current[key] = el;
      },
      [sectionRefs],
    );

    useEffect(() => {
      onSnapshotChange?.({
        formData,
        recurrenceType: recurrence.type,
        reminderType: reminder.type,
        manualApproversCount: manualApprovers.filter((a) => a.approverUserId).length,
        checklistCount: isEdit ? liveChecklistCount : checklistItems.length,
        attachmentCount: selectedFiles.length,
        submitAttempted,
        loadingData,
        users,
        departments,
        projects,
        folders,
      });
    }, [
      formData,
      recurrence.type,
      reminder.type,
      manualApprovers,
      checklistItems.length,
      liveChecklistCount,
      isEdit,
      selectedFiles.length,
      submitAttempted,
      loadingData,
      users,
      departments,
      projects,
      folders,
      onSnapshotChange,
    ]);

    useEffect(() => {
      onDirtyChange?.(
        Boolean(
          formData.title.trim() ||
            formData.description.trim() ||
            formData.assigneeId ||
            checklistItems.length ||
            selectedFiles.length ||
            initialComment.trim(),
        ),
      );
    }, [formData, checklistItems.length, selectedFiles.length, initialComment, onDirtyChange]);

    // Auto-populate project and folder from sidebar selection
    useEffect(() => {
        // Only auto-populate if form doesn't already have values and no initialData
        if (!initialData?.projectId && !initialData?.folderId) {
            if (selectedProjectId === 'all') {
                // Clear project/folder when "All Tasks" is selected
                setFormData(prev => ({
                    ...prev,
                    projectId: '',
                    folderId: '',
                }));
            } else if (selectedFolderId && !formData.folderId) {
                // When folder is selected, both projectId and folderId are set in store
                setFormData(prev => ({
                    ...prev,
                    projectId: selectedProjectId && selectedProjectId !== 'all' ? selectedProjectId : prev.projectId,
                    folderId: selectedFolderId,
                }));
            } else if (selectedProjectId && selectedProjectId !== 'all' && !formData.projectId && !selectedFolderId) {
                // Only set project if no folder is selected (folder implies project)
                setFormData(prev => ({
                    ...prev,
                    projectId: selectedProjectId,
                }));
            }
        }
    }, [selectedFolderId, selectedProjectId, initialData?.folderId, initialData?.projectId]);

    // Click outside to collapse forms
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            // Collapse recurrence if clicking outside
            if (recurrenceRef.current && !recurrenceRef.current.contains(event.target as Node)) {
                if (recurrence.type !== 'none') {
                    // Only collapse if form is empty (no meaningful data)
                    const hasData = recurrence.interval > 1 || 
                                   recurrence.durationDays || 
                                   recurrence.weekdays.length > 0 ||
                                   recurrence.ends !== 'never' ||
                                   recurrence.endDate !== null;
                    if (!hasData) {
                        setRecurrence((prev) => ({ ...prev, type: 'none' }));
                    }
                }
            }
            
            // Collapse reminder if clicking outside
            if (reminderRef.current && !reminderRef.current.contains(event.target as Node)) {
                if (reminder.type !== 'none') {
                    // Only collapse if form is empty (no meaningful data)
                    const hasData = reminder.frequency > 1 || 
                                   reminder.weekdays.length > 0 ||
                                   reminder.monthlyDay !== 1 ||
                                   reminder.startDate !== null ||
                                   reminder.endDate !== null;
                    if (!hasData) {
                        setReminder({
                            type: 'none',
                            frequency: 1,
                            weekdays: [],
                            monthlyDay: 1,
                            startDate: null,
                            endDate: null,
                        });
                    }
                }
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [recurrence, reminder]);

    // Fetch folders when project is selected
    useEffect(() => {
        const fetchFolders = async () => {
            // Use formData.projectId first, then fall back to selectedProjectId
            const projectIdToUse = formData.projectId || 
                (selectedProjectId && selectedProjectId !== 'all' ? selectedProjectId : null);
            
            if (projectIdToUse) {
                try {
                    const foldersRes = await api.get(`/task-folders?projectId=${projectIdToUse}`);
                    const fetchedFolders = foldersRes.data || [];
                    setFolders(fetchedFolders);
                } catch (error) {
                    console.error('Failed to load folders', error);
                    setFolders([]);
                }
            } else {
                setFolders([]);
            }
        };
        fetchFolders();
    }, [formData.projectId, selectedProjectId]);

    const filteredAssignees = useMemo(() => {
        if (!formData.departmentId) return users;
        return users.filter((candidate) => candidate.departmentId === formData.departmentId);
    }, [users, formData.departmentId]);

    // Filter folders by selected project
    const filteredFolders = useMemo(() => {
        if (!formData.projectId) return [];
        return folders.filter((folder) => folder.projectId === formData.projectId);
    }, [folders, formData.projectId]);

    const projectOptions = useMemo(
      () => projects.filter((p) => !p.isArchived).map((p) => ({ id: p.id, label: p.name })),
      [projects],
    );

    const departmentOptions = useMemo(
      () => departments.map((d) => ({ id: d.id, label: d.name })),
      [departments],
    );

    const folderOptions = useMemo(
      () => filteredFolders.map((f) => ({ id: f.id, label: f.name })),
      [filteredFolders],
    );

    const handleProjectChange = (projectId: string | null) => {
      setFormData((prev) => ({
        ...prev,
        projectId: projectId || '',
        folderId: '',
      }));
    };

    const handleDepartmentChange = (departmentId: string | null) => {
      setFormData((prev) => {
        const next = { ...prev, departmentId: departmentId || '' };
        const present = users.find((candidate) => candidate.id === prev.assigneeId);
        const departmentMatches = present?.departmentId === (departmentId || '') || !departmentId;
        if (!departmentMatches) next.assigneeId = '';
        return next;
      });
    };
    
    const handleInputChange = (
        event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
    ) => {
        const { name, value } = event.target;
        setFormData((prev) => {
            const next = { ...prev, [name]: value };
            
            // Auto-populate department when assignee is selected
            if (name === 'assigneeId' && value) {
                const selectedUser = users.find((u) => u.id === value);
                if (selectedUser?.departmentId) {
                    next.departmentId = selectedUser.departmentId;
                }
            }
            
            if (name === 'departmentId') {
                const present = users.find((candidate) => candidate.id === prev.assigneeId);
                const departmentMatches = present?.departmentId === value || value === '';
                if (!departmentMatches) {
                    next.assigneeId = '';
                }
            }
            // Clear folder when project changes
            if (name === 'projectId') {
                next.folderId = '';
            }
            return next;
        });
    };

    const toggleWeekday = (weekday: string) => {
        setRecurrence((prev) => {
          const exists = prev.weekdays.includes(weekday);
          return {
            ...prev,
            weekdays: exists
              ? prev.weekdays.filter((d) => d !== weekday)
              : [...prev.weekdays, weekday],
          };
        });
    };

    const toggleReminderWeekday = (weekday: string) => {
        setReminder((prev) => {
          const exists = prev.weekdays.includes(weekday);
          return {
            ...prev,
            weekdays: exists
              ? prev.weekdays.filter((d) => d !== weekday)
              : [...prev.weekdays, weekday],
          };
        });
      };

    const handleFilesSelected = (files: FileList | File[]) => {
        const incoming = Array.from(files);
        const existingNames = new Set(selectedFiles.map((file) => file.name));
        const filtered = incoming.filter((file) => !existingNames.has(file.name));
        if (filtered.length === 0) {
          setAttachmentsError('These files are already attached.');
          return;
        }
        setAttachmentsError(null);
        setSelectedFiles((prev) => [...prev, ...filtered]);
    };

    const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files) {
          handleFilesSelected(event.target.files);
          event.target.value = '';
        }
    };

    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        if (event.dataTransfer.files?.length) {
          handleFilesSelected(event.dataTransfer.files);
        }
    };

    const removeFile = (index: number) => {
        setSelectedFiles((prev) => prev.filter((_, idx) => idx !== index));
    };

    const addManualApprover = () => {
        setManualApprovers((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            approverUserId: '',
            levelOrder: prev.length + 1,
          },
        ]);
    };

    const updateManualApprover = (
        id: string,
        field: 'approverUserId' | 'levelOrder',
        value: string | number
      ) => {
        setManualApprovers((prev) =>
          prev.map((approver) =>
            approver.id === id ? { ...approver, [field]: value } : approver
          )
        );
    };

    const removeManualApprover = (id: string) => {
        setManualApprovers((prev) => prev.filter((approver) => approver.id !== id));
    };

    const addChecklistItem = () => {
        if (!newChecklistTitle.trim()) return;
        setChecklistItems((prev) => [
            ...prev,
            {
                title: newChecklistTitle.trim(),
                assigneeId: newChecklistAssigneeId || '',
            },
        ]);
        setNewChecklistTitle('');
        setNewChecklistAssigneeId('');
        setChecklistAddRowOpen(true);
    };

    const removeChecklistItem = (index: number) => {
        setChecklistItems((prev) => prev.filter((_, idx) => idx !== index));
    };

    const handleStartEdit = (index: number) => {
        setEditingIndex(index);
        setEditingTitle(checklistItems[index].title);
    };

    const handleSaveEdit = (index: number) => {
        if (!editingTitle.trim()) return;
        setChecklistItems((prev) =>
            prev.map((item, idx) =>
                idx === index ? { ...item, title: editingTitle.trim() } : item
            )
        );
        setEditingIndex(null);
        setEditingTitle('');
    };

    const handleCancelEdit = () => {
        setEditingIndex(null);
        setEditingTitle('');
    };

    const buildRecurrenceRule = () => {
        if (recurrence.type === 'none') return null;
    
        const endDate =
          recurrence.ends === 'on_date' && recurrence.endDate
            ? recurrence.endDate.toISOString().split('T')[0]
            : undefined;
    
        // Calculate durationDays from startDate and dueDate if not explicitly set
        let durationDays = recurrence.durationDays;
        if (!durationDays && formData.startDate && formData.dueDate) {
          const start = new Date(formData.startDate);
          const due = new Date(formData.dueDate);
          const diffTime = due.getTime() - start.getTime();
          durationDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        }
    
        const rule = {
          interval: recurrence.interval,
          weekdays: recurrence.type === 'weekly' ? recurrence.weekdays : undefined,
          monthlyDay: recurrence.type === 'monthly' ? recurrence.monthlyDay : undefined,
          ends: recurrence.ends,
          endDate,
          occurrences: recurrence.ends === 'after' ? recurrence.occurrences : undefined,
          durationDays: durationDays && durationDays > 0 ? durationDays : undefined,
        };
    
        return JSON.stringify(rule);
    };

    const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        
        // Validation for required fields
        if (!formData.title.trim()) {
            alert('Title is required');
            return;
        }
        if (!formData.projectId) {
            alert('Project is required');
            return;
        }
        if (!formData.assigneeId) {
            alert('Assignee is required');
            return;
        }
        if (!formData.dueDate) {
            alert('Due date is required');
            return;
        }
        
        // Validation for recurring tasks: Task Completion Duration is required for weekly/monthly/yearly
        if (recurrence.type !== 'none' && recurrence.type !== 'daily' && !recurrence.durationDays) {
            alert('Task Completion Duration is required for weekly, monthly, and yearly recurring tasks');
            return;
        }
        
        // Validation: Recurrence and Reminder are mutually exclusive
        if (recurrence.type !== 'none' && reminder.type !== 'none') {
            alert('Task cannot have both recurrence and reminder. Please choose one.');
            return;
        }

        // Validation: Specific approval type requires at least one approver
        if (!approvalWorkflowLocked && formData.approvalType === 'specific') {
            const validApprovers = manualApprovers.filter(a => a.approverUserId);
            if (validApprovers.length === 0) {
                alert('Please add at least one approver for "Specific Approver" approval type');
                return;
            }
        }
        
        const payload: any = {
            title: formData.title.trim(),
            description: formData.description.trim() || null,
            assigneeId: formData.assigneeId || null,
            departmentId: formData.departmentId || null,
            amount: formData.amount ? parseFloat(formData.amount) : null,
            ...(approvalWorkflowLocked ? {} : { approvalType: formData.approvalType }),
            priorityFlag: formData.priorityFlag,
            priorityNotes: formData.priorityNotes || null,
            startDate: formData.startDate ? (() => {
              const year = formData.startDate.getFullYear();
              const month = String(formData.startDate.getMonth() + 1).padStart(2, '0');
              const day = String(formData.startDate.getDate()).padStart(2, '0');
              return `${year}-${month}-${day}`;
            })() : null,
            dueDate: formData.dueDate ? (() => {
              const year = formData.dueDate.getFullYear();
              const month = String(formData.dueDate.getMonth() + 1).padStart(2, '0');
              const day = String(formData.dueDate.getDate()).padStart(2, '0');
              return `${year}-${month}-${day}`;
            })() : null,
            recurrenceType: recurrence.type,
            recurrenceRule: buildRecurrenceRule(),
            // Reminder fields
            reminderType: reminder.type,
            reminderFrequency: reminder.frequency,
            reminderRule: reminder.type !== 'none' ? JSON.stringify({
              interval: reminder.frequency,
              weekdays: reminder.type === 'weekly' ? reminder.weekdays : undefined,
              monthlyDay: reminder.type === 'monthly' ? reminder.monthlyDay : undefined,
            }) : null,
            reminderStartDate: reminder.startDate ? (() => {
              const year = reminder.startDate.getFullYear();
              const month = String(reminder.startDate.getMonth() + 1).padStart(2, '0');
              const day = String(reminder.startDate.getDate()).padStart(2, '0');
              return `${year}-${month}-${day}`;
            })() : null,
            reminderEndDate: reminder.endDate ? (() => {
              const year = reminder.endDate.getFullYear();
              const month = String(reminder.endDate.getMonth() + 1).padStart(2, '0');
              const day = String(reminder.endDate.getDate()).padStart(2, '0');
              return `${year}-${month}-${day}`;
            })() : null,
            projectId: formData.projectId || null,
            folderId: formData.folderId || null,
        };

        if (!approvalWorkflowLocked) {
          if (formData.approvalType === 'specific' && manualApprovers.length > 0) {
            payload.manualApprovers = manualApprovers
              .filter((approver) => approver.approverUserId)
              .map((approver) => ({
                approverUserId: approver.approverUserId,
                levelOrder: Number(approver.levelOrder) || 1,
              }));
          }

          if (formData.approvalType === 'predefined' && formData.approvalTemplateId) {
            payload.approvalTemplateId = formData.approvalTemplateId;
          }
        } else {
          delete payload.approvalType;
        }

        await onSubmit(
          payload,
          isEdit ? [] : selectedFiles,
          isEdit ? '' : initialComment,
          isEdit ? [] : checklistItems,
        );
    };

    const fieldError = (ok: boolean) =>
      submitAttempted && !ok ? ' border-red-300 dark:border-red-700' : '';


    if (loadingData) {
      return (
        <div className="flex flex-col gap-6 pt-5">
          <div className="h-9 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
          <div className="h-20 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        </div>
      );
    }

    return (
        <form id={formId ?? 'task-create-form'} onSubmit={handleFormSubmit} className="flex flex-col">
                {/* ── DEFINE: title → description → placement (mirrors Task Detail's hero block) ── */}
                <div ref={sectionRef('identity')} className="scroll-mt-28 pb-6">
                <input
                  id="title"
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  required
                  maxLength={200}
                  placeholder="Task title"
                  aria-label="Task title"
                  aria-required="true"
                  className={`w-full border-0 border-b-2 bg-transparent px-0 pb-2 text-[27px] font-semibold leading-tight tracking-tight text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-0 dark:text-slate-100 dark:placeholder:text-slate-500 ${
                    submitAttempted && !formData.title.trim()
                      ? 'border-red-400 dark:border-red-500'
                      : 'border-slate-200 focus:border-indigo-400 dark:border-slate-600 dark:focus:border-indigo-500'
                  }`}
                />

                <textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  rows={3}
                  placeholder="Add a description…"
                  aria-label="Description"
                  className="mt-3 w-full max-w-[70ch] resize-y border-0 bg-transparent px-0 text-sm leading-relaxed text-slate-600 placeholder:text-slate-400 focus:outline-none focus:ring-0 dark:text-slate-300 dark:placeholder:text-slate-600"
                />

                <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
                  <div>
                    <FieldLabel required>Project</FieldLabel>
                    <SearchableSelect
                      options={projectOptions}
                      value={formData.projectId || null}
                      onChange={handleProjectChange}
                      placeholder="Search project…"
                      className="mt-1"
                      hasError={submitAttempted && !formData.projectId}
                    />
                  </div>

                  <div>
                    <FieldLabel>Folder</FieldLabel>
                    <SearchableSelect
                      options={folderOptions}
                      value={formData.folderId || null}
                      onChange={(folderId) =>
                        setFormData((prev) => ({ ...prev, folderId: folderId || '' }))
                      }
                      placeholder={formData.projectId ? 'Search folder…' : 'Select a project first'}
                      disabled={!formData.projectId}
                      className="mt-1"
                    />
                  </div>
                </div>
                </div>

                <SectionDivider />

                <div ref={sectionRef('ownership')} className="scroll-mt-28 pt-5 pb-6">
                    <SectionLabel>Ownership &amp; Schedule</SectionLabel>
              <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                {/* Department first (swapped position) */}
                <div className="relative z-50">
                  <FieldLabel>Department</FieldLabel>
                  <SearchableSelect
                    options={departmentOptions}
                    value={formData.departmentId || null}
                    onChange={handleDepartmentChange}
                    placeholder="Search department…"
                    className="mt-1"
                  />
                </div>

                {/* Assign To second (swapped position) */}
                <div className="relative z-[100]">
                  <FieldLabel htmlFor="assigneeId" required>Assignee</FieldLabel>
                  <SearchableUserSelect
                    users={filteredAssignees}
                    value={formData.assigneeId}
                    onChange={(userId) => {
                      // Update assignee and auto-populate department
                      const selectedUser = users.find((u) => u.id === userId);
                      setFormData((prev) => ({
                        ...prev,
                        assigneeId: userId || '',
                        departmentId: selectedUser?.departmentId || prev.departmentId,
                      }));
                    }}
                    placeholder={filteredAssignees.length === 0 && formData.departmentId 
                      ? "No users in selected department" 
                      : "Select teammate…"}
                    disabled={false}
                    className="mt-1"
                  />
                  {filteredAssignees.length === 0 && formData.departmentId && (
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      No users available in selected department
                    </p>
                  )}
                </div>

                {/* Date Range and Priority Flag in a single row */}
                <div className="sm:col-span-2">
                  <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                    {/* Date Range */}
                    <div>
                  <FieldLabel required>Start &amp; Due</FieldLabel>
                      <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2">
                    <div className="flex-1">
                      <label htmlFor="startDate" className="sr-only">Start Date</label>
                      <ModernCalendar
                        id="startDate"
                        name="startDate"
                        value={formData.startDate}
                        onChange={(date) => setFormData(prev => ({...prev, startDate: date}))}
                        placeholder="Start date"
                        excludeWeekends={true}
                        excludeHolidays={true}
                      />
                    </div>
                    <span className="hidden text-slate-400 sm:inline-block">→</span>
                    <div className="flex-1">
                      <label htmlFor="dueDate" className="sr-only">Due Date</label>
                      <ModernCalendar
                        id="dueDate"
                        name="dueDate"
                        value={formData.dueDate}
                        onChange={(date) => setFormData(prev => ({...prev, dueDate: date}))}
                        placeholder="Due date *"
                        required
                        excludeWeekends={true}
                        excludeHolidays={true}
                      />
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    Due date is required and must be after start date.
                  </p>
                    </div>

                    {/* Priority Flag */}
                    <div>
                      <FieldLabel htmlFor="priorityFlag">Priority</FieldLabel>
                      <div className="mt-1">
                        <PriorityFlagDropdown
                          value={formData.priorityFlag as TaskFlag}
                          onChange={(flag) => setFormData(prev => ({ ...prev, priorityFlag: flag }))}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
                </div>

                <SectionDivider />

                <Disclosure
                  label="Scheduling Options"
                  open={schedulingOpen}
                  onToggle={() => setSchedulingOpen((v) => !v)}
                  innerRef={sectionRef('scheduling')}
                >
                {/* Recurrence & Reminder Configuration */}
                <div>
                  {/* Buttons Row - Show when both are 'none' */}
                  {recurrence.type === 'none' && reminder.type === 'none' && (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setReminder((prev) => ({ ...prev, type: 'none' }));
                          setRecurrence((prev) => ({ ...prev, type: 'daily' }));
                        }}
                        className={detailPage.btnSecondary}
                      >
                        Add Recurrence
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRecurrence((prev) => ({ ...prev, type: 'none' }));
                          setReminder((prev) => ({
                            ...prev,
                            type: 'daily',
                            startDate: formData.startDate ? new Date(formData.startDate) : null,
                            endDate: formData.dueDate ? new Date(formData.dueDate) : null,
                          }));
                        }}
                        className={detailPage.btnSecondary}
                      >
                        Add Reminder
                      </button>
                    </div>
                  )}

                  {/* Recurrence Form */}
                  {recurrence.type !== 'none' && (
                  <div ref={recurrenceRef} className="mt-2 space-y-4 rounded-xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-700 dark:bg-slate-900/40">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {(['none', 'daily', 'weekly', 'monthly'] as RecurrenceType[]).map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => {
                            // Disable reminder when enabling recurrence (mutually exclusive)
                            if (type !== 'none') {
                              setReminder((prev) => ({ ...prev, type: 'none' }));
                            }
                            setRecurrence((prev) => ({
                              ...prev,
                              type,
                            }));
                          }}
                          className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize transition focus:outline-none focus:ring-2 focus:ring-indigo-200 ${
                            recurrence.type === type
                              ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-900/30 dark:text-indigo-300'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                    <>
                        {/* Repeat every, Task Completion Duration, and Day of month in same row */}
                        <div className={`grid grid-cols-1 gap-4 ${recurrence.type === 'monthly' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
                          <div>
                            <FieldLabel>Repeat every</FieldLabel>
                            <div className="mt-1 flex items-center gap-2">
                              <input
                                type="number"
                                min={1}
                                max={30}
                                value={recurrence.interval}
                                onChange={(event) =>
                                  setRecurrence((prev) => ({
                                    ...prev,
                                    interval: Number(event.target.value) || 1,
                                  }))
                                }
                                className="w-20 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              />
                              <span className="text-sm text-slate-600 dark:text-slate-300">
                                {recurrence.type === 'daily'
                                  ? 'day(s)'
                                  : recurrence.type === 'weekly'
                                  ? 'week(s)'
                                  : 'month(s)'}
                              </span>
                            </div>
                          </div>

                          {/* Task Completion Duration for Recurring Tasks */}
                          <div>
                            {(() => {
                              const isRequired = (recurrence.type === 'weekly' || recurrence.type === 'monthly');
                              return (
                                <>
                                  <FieldLabel required={isRequired}>Task Completion Duration</FieldLabel>
                            <div className="mt-1 flex items-center gap-2">
                              <input
                                type="number"
                                min={1}
                                max={365}
                                      required={isRequired}
                                value={recurrence.durationDays || ''}
                                onChange={(event) => {
                                  const value = event.target.value;
                                  setRecurrence((prev) => ({
                                    ...prev,
                                    durationDays: value ? Math.max(Number(value) || 1, 1) : undefined,
                                  }));
                                }}
                                placeholder={recurrence.type === 'daily' ? "Auto (default: 1 day)" : "Required"}
                                className={`w-24 rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-200 ${
                                        isRequired && !recurrence.durationDays
                                    ? 'border-red-300 bg-red-50 dark:border-red-700 dark:bg-red-900/20 text-slate-900 dark:text-slate-100'
                                    : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:border-indigo-500'
                                }`}
                              />
                              <span className="text-sm text-slate-600 dark:text-slate-300">
                                day(s)
                              </span>
                            </div>
                                </>
                              );
                            })()}
                          </div>

                          {/* Day of month - only shown for monthly recurrence, on same row */}
                          {recurrence.type === 'monthly' && (
                            <div>
                              <FieldLabel>Day of month</FieldLabel>
                              <input
                                type="number"
                                min={1}
                                max={31}
                                value={recurrence.monthlyDay}
                                onChange={(event) =>
                                  setRecurrence((prev) => ({
                                    ...prev,
                                    monthlyDay: Math.min(Math.max(Number(event.target.value) || 1, 1), 31),
                                  }))
                                }
                                className="mt-1 w-24 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              />
                            </div>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {recurrence.type === 'daily' 
                            ? 'Duration: How long should each recurring task take to complete? If not specified, defaults to 1 day.'
                            : (recurrence.type === 'weekly' || recurrence.type === 'monthly')
                            ? 'Duration: How long should each recurring task take to complete? This field is required for weekly, monthly, and yearly recurring tasks.'
                            : 'Duration: How long should each recurring task take to complete? If not specified, duration will be calculated from start and due dates.'
                          }
                        </p>

                        {recurrence.type === 'weekly' && (
                          <div>
                            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                              On weekdays
                            </p>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              One day = once per week. Multiple days = one instance on each selected day every week (e.g. Mon + Wed + Fri → 3 per week).
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {WEEKDAYS.map((day) => {
                                const active = recurrence.weekdays.includes(day.value);
                                return (
                                  <button
                                    key={day.value}
                                    type="button"
                                    onClick={() => toggleWeekday(day.value)}
                                    className={`rounded-full border px-3 py-1 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-indigo-200 ${
                                      active
                                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-900/30 dark:text-indigo-300'
                                        : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                                    }`}
                                  >
                                    {day.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div>
                          <div className="mb-2">
                            <FieldLabel>Recurrence ends</FieldLabel>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            {(['never', 'on_date', 'after'] as RecurrenceEnds[]).map((endType) => (
                              <button
                                key={endType}
                                type="button"
                                onClick={() =>
                                  setRecurrence((prev) => ({
                                    ...prev,
                                    ends: endType,
                                    endDate: endType === 'on_date' ? prev.endDate : null,
                                  }))
                                }
                                className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize transition focus:outline-none focus:ring-2 focus:ring-indigo-200 ${
                                  recurrence.ends === endType
                                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-900/30 dark:text-indigo-300'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                                }`}
                              >
                                {endType === 'on_date' ? 'On date' : endType === 'after' ? 'After' : 'Never'}
                              </button>
                            ))}
                          </div>
                          {recurrence.ends === 'on_date' && (
                            <div className="mt-3">
                              <div className="mb-1.5">
                                <FieldLabel>End date</FieldLabel>
                              </div>
                              <ModernCalendar
                                id="recurrenceEndDate"
                                name="recurrenceEndDate"
                                value={recurrence.endDate}
                                onChange={(date) =>
                                  setRecurrence((prev) => ({
                                    ...prev,
                                    endDate: date,
                                  }))
                                }
                                minDate={formData.startDate || undefined}
                                placeholder="Select end date"
                              />
                            </div>
                          )}
                          {recurrence.ends === 'after' && (
                            <div className="mt-3">
                              <div className="mb-1.5">
                                <FieldLabel>Number of occurrences</FieldLabel>
                              </div>
                              <div className="flex items-center gap-2">
                                <input
                                  type="number"
                                  min={1}
                                  max={999}
                                  value={recurrence.occurrences}
                                  onChange={(event) =>
                                    setRecurrence((prev) => ({
                                      ...prev,
                                      occurrences: Math.max(Number(event.target.value) || 1, 1),
                                    }))
                                  }
                                  className="w-24 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                                />
                                <span className="text-sm text-slate-600 dark:text-slate-300">
                                  time(s)
                                </span>
                              </div>
                              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                                The task will stop recurring after this many occurrences.
                              </p>
                            </div>
                          )}
                        </div>
                      </>
                  </div>
                  )}

                  {/* Reminder Form */}
                  {reminder.type !== 'none' && (
                    <div ref={reminderRef} className="mt-2 space-y-3 rounded-lg border border-slate-100 bg-slate-50/60 p-3 dark:border-slate-700 dark:bg-slate-900/40">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-medium text-slate-700 dark:text-slate-200">
                          Reminder Settings
                        </h4>
                        <button
                          type="button"
                          onClick={() => {
                            setReminder({
                              type: 'none',
                              frequency: 1,
                              weekdays: [],
                              monthlyDay: 1,
                              startDate: null,
                              endDate: null,
                            });
                          }}
                          className="text-slate-400 transition hover:text-slate-600 dark:hover:text-slate-300"
                          title="Remove reminder"
                        >
                          <svg
                            className="h-5 w-5"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M6 18L18 6M6 6l12 12"
                            />
                          </svg>
                        </button>
                      </div>
                      <div>
                        <label className="mb-1.5 block text-[11px] font-normal uppercase tracking-wider text-slate-400">
                          Frequency
                        </label>
                        <select
                          value={reminder.type}
                          onChange={(e) => setReminder((prev) => ({ 
                            ...prev, 
                            type: e.target.value as any,
                            weekdays: e.target.value === 'weekly' ? prev.weekdays : [],
                            monthlyDay: e.target.value === 'monthly' ? prev.monthlyDay : 1,
                          }))}
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          <option value="none">No reminders</option>
                          <option value="daily">Daily</option>
                          <option value="weekly">Weekly</option>
                          <option value="monthly">Monthly</option>
                        </select>
                      </div>
                      <>
                          <div>
                            <label className="mb-1.5 block text-[11px] font-normal uppercase tracking-wider text-slate-400">
                              Every
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min={1}
                                max={30}
                                value={reminder.frequency}
                                onChange={(e) => setReminder((prev) => ({ 
                                  ...prev, 
                                  frequency: Math.max(1, parseInt(e.target.value) || 1) 
                                }))}
                                className="w-20 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              />
                              <span className="text-xs text-slate-600 dark:text-slate-300">
                                {reminder.type === 'daily' ? 'day(s)' :
                                 reminder.type === 'weekly' ? 'week(s)' :
                                 'month(s)'}
                              </span>
                            </div>
                          </div>

                          {/* Day of month - only shown for monthly reminders */}
                          {reminder.type === 'monthly' && (
                            <div>
                              <label className="mb-1.5 block text-[11px] font-normal uppercase tracking-wider text-slate-400">
                                Day of month
                              </label>
                              <input
                                type="number"
                                min={1}
                                max={31}
                                value={reminder.monthlyDay}
                                onChange={(e) => setReminder((prev) => ({
                                  ...prev,
                                  monthlyDay: Math.min(Math.max(Number(e.target.value) || 1, 1), 31),
                                }))}
                                className="w-24 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              />
                            </div>
                          )}

                          {/* Weekday selection - only shown for weekly reminders */}
                          {reminder.type === 'weekly' && (
                            <div>
                              <label className="mb-1.5 block text-[11px] font-normal uppercase tracking-wider text-slate-400">
                                On
                              </label>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {WEEKDAYS.map((day) => {
                                  const active = reminder.weekdays.includes(day.value);
                                  return (
                                    <button
                                      key={day.value}
                                      type="button"
                                      onClick={() => toggleReminderWeekday(day.value)}
                                      className={`rounded-full border px-3 py-1 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-indigo-200 ${
                                        active
                                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-900/30 dark:text-indigo-300'
                                          : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                                      }`}
                                    >
                                      {day.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="mb-1.5 block text-[11px] font-normal uppercase tracking-wider text-slate-400">
                                Start Date
                              </label>
                              <ModernCalendar
                                id="reminderStartDate"
                                name="reminderStartDate"
                                value={reminder.startDate}
                                onChange={(date) => setReminder((prev) => ({ ...prev, startDate: date }))}
                                minDate={formData.startDate || undefined}
                                placeholder="Start date"
                              />
                            </div>
                            <div>
                              <label className="mb-1.5 block text-[11px] font-normal uppercase tracking-wider text-slate-400">
                                End Date
                              </label>
                              <ModernCalendar
                                id="reminderEndDate"
                                name="reminderEndDate"
                                value={reminder.endDate}
                                onChange={(date) => setReminder((prev) => ({ ...prev, endDate: date }))}
                                minDate={reminder.startDate || formData.startDate || undefined}
                                placeholder="End date"
                              />
                            </div>
                          </div>
                        </>
                    </div>
                  )}
                </div>
                </Disclosure>

                <SectionDivider />

                <Disclosure
                  label="Approval Workflow"
                  open={approvalOpen}
                  onToggle={() => setApprovalOpen((v) => !v)}
                  innerRef={sectionRef('approval')}
                >
                {approvalWorkflowLocked ? (
                  <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-800/40">
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {approvalLockHint ||
                        'The approval type and approver list cannot be changed in the current task state.'}
                    </p>
                    <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
                      Current:{' '}
                      <span className="font-medium capitalize">{formData.approvalType}</span>
                      {formData.approvalType === 'predefined' && formData.approvalTemplateId && (
                        <span className="text-slate-500">
                          {' '}
                          (
                          {approvalTemplates.find((t) => t.id === formData.approvalTemplateId)?.name ||
                            'template selected'}
                          )
                        </span>
                      )}
                    </p>
                  </div>
                ) : (
                <>
                {/* Approval Type + Manual Approvers inline */}
                <div>
                  <div className="space-y-2">
                    {/* 360 Approval Option */}
                    <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                      formData.approvalType === '360'
                        ? detailPage.optionSelected
                        : detailPage.optionIdle
                    }`}>
                      <input
                        type="radio"
                        name="approvalType"
                        value="360"
                        checked={formData.approvalType === '360'}
                        onChange={(event) => {
                          handleInputChange(event);
                          setManualApprovers([]);
                          setFormData(prev => ({ ...prev, approvalTemplateId: '' }));
                        }}
                        className="mt-0.5 h-4 w-4 flex-shrink-0 border-slate-300 text-indigo-600 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            360° Approval
                          </span>
                          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                            Auto
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          Automatically routes approval requests in reverse order of the forward path.
                        </p>
                      </div>
                    </label>

                    {/* Specific Approvers Option */}
                    <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                      formData.approvalType === 'specific'
                        ? detailPage.optionSelected
                        : detailPage.optionIdle
                    }`}>
                      <input
                        type="radio"
                        name="approvalType"
                        value="specific"
                        checked={formData.approvalType === 'specific'}
                        onChange={(event) => {
                          handleInputChange(event);
                          setFormData(prev => ({ ...prev, approvalTemplateId: '' }));
                        }}
                        className="mt-0.5 h-4 w-4 flex-shrink-0 border-slate-300 text-indigo-600 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            Specific Approvers
                          </span>
                          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                            Manual
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          Manually select reviewers and define the approval order.
                        </p>
                      </div>
                    </label>

                    {/* Predefined Template Option */}
                    <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                      formData.approvalType === 'predefined'
                        ? detailPage.optionSelected
                        : detailPage.optionIdle
                    }`}>
                      <input
                        type="radio"
                        name="approvalType"
                        value="predefined"
                        checked={formData.approvalType === 'predefined'}
                        onChange={(event) => {
                          handleInputChange(event);
                          setManualApprovers([]);
                        }}
                        className="mt-0.5 h-4 w-4 flex-shrink-0 border-slate-300 text-indigo-600 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            Predefined Template
                          </span>
                          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                            Template
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          Use admin-defined templates based on department, amount, or task type.
                        </p>
                      </div>
                    </label>

                    {/* Template Selection Dropdown - shown when predefined is selected */}
                    {formData.approvalType === 'predefined' && (
                      <div className="mt-3 pl-7">
                        {approvalTemplates.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-slate-200 px-4 py-5 text-center dark:border-slate-700">
                            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                              No active templates available
                            </p>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              Contact your administrator to create approval templates.
                            </p>
                          </div>
                        ) : (
                          <div className="relative z-50">
                            <FieldLabel required>Choose Template</FieldLabel>
                            <select
                              name="approvalTemplateId"
                              value={formData.approvalTemplateId}
                              onChange={handleInputChange}
                              required={formData.approvalType === 'predefined'}
                              className={`${detailPage.fieldSelect} mt-1`}
                            >
                              <option value="">-- Select a template --</option>
                              {approvalTemplates.map((template) => (
                                <option key={template.id} value={template.id}>
                                  {template.name}
                                  {template.stages && template.stages.length > 0 && (
                                    ` (${template.stages.length} stage${template.stages.length > 1 ? 's' : ''})`
                                  )}
                                </option>
                              ))}
                            </select>
                            {formData.approvalTemplateId && (
                              <div className="mt-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                                {(() => {
                                  const selectedTemplate = approvalTemplates.find(t => t.id === formData.approvalTemplateId);
                                  if (!selectedTemplate || !selectedTemplate.stages || selectedTemplate.stages.length === 0) {
                                    return (
                                      <p className="text-xs text-slate-600 dark:text-slate-400">
                                        No approval stages defined for this template.
                                      </p>
                                    );
                                  }
                                  return (
                                    <div>
                                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                                        Approval Flow:
                                      </p>
                                      <div className="space-y-1.5">
                                        {selectedTemplate.stages
                                          .sort((a, b) => a.levelOrder - b.levelOrder)
                                          .map((stage, idx) => (
                                            <div key={idx} className="flex items-center gap-2 text-xs">
                                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                                                {stage.levelOrder}
                                              </span>
                                              <span className="text-slate-600 dark:text-slate-400">
                                                {stage.approverType === 'user' ? 'User' : stage.approverType === 'role' ? 'Role' : 'Dynamic Role'}: <span className="font-medium text-slate-700 dark:text-slate-300">{stage.approverValue}</span>
                                              </span>
                                            </div>
                                          ))}
                                      </div>
                                    </div>
                                  );
                                })()}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* None (No Approval) Option */}
                    <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                      formData.approvalType === 'none'
                        ? detailPage.optionSelected
                        : detailPage.optionIdle
                    }`}>
                      <input
                        type="radio"
                        name="approvalType"
                        value="none"
                        checked={formData.approvalType === 'none'}
                        onChange={(event) => {
                          handleInputChange(event);
                          setManualApprovers([]);
                          setFormData(prev => ({ ...prev, approvalTemplateId: '' }));
                        }}
                        className="mt-0.5 h-4 w-4 flex-shrink-0 border-slate-300 text-indigo-600 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            No Approval Required
                          </span>
                          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                            None
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          Task will be created without requiring any approval workflow.
                        </p>
                      </div>
                    </label>
                  </div>
                </div>
                {formData.approvalType === 'specific' && (
                  <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex-1">
                        <SectionLabel className="mb-1">Approval Chain</SectionLabel>
                        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          Reviewed in sequence. Lower level numbers are reviewed first.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={addManualApprover}
                        className={detailPage.btnSecondary}
                      >
                        Add Approver
                      </button>
                    </div>

                    <div className="mt-4 space-y-3">
                      {manualApprovers.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center dark:border-slate-700">
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                            No approvers added yet
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Use "Add Approver" to build the chain.
                          </p>
                        </div>
                      ) : (
                        <>
                          {/* Approval Chain Preview */}
                          {manualApprovers.length > 0 && (
                            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                              <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                                Preview
                              </span>
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                {[...manualApprovers]
                                  .sort((a, b) => a.levelOrder - b.levelOrder)
                                  .map((approver, index) => {
                                    const user = users.find((u) => u.id === approver.approverUserId);
                                    return (
                                      <div key={approver.id} className="flex items-center gap-2">
                                        <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                                            {approver.levelOrder}
                                          </span>
                                          <span className="max-w-[120px] truncate">
                                            {user ? user.name : 'Select user'}
                                          </span>
                                        </div>
                                        {index < manualApprovers.length - 1 && (
                                          <svg className="h-4 w-4 text-slate-300 dark:text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                          </svg>
                                        )}
                                      </div>
                                    );
                                  })}
                              </div>
                            </div>
                          )}

                          {/* Approver Cards */}
                          {manualApprovers.map((approver, index) => (
                            <div
                              key={approver.id}
                              className="rounded-lg border border-slate-200 p-3 dark:border-slate-700"
                            >
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
                                {/* Level Badge */}
                                <div className="flex flex-shrink-0 items-center gap-3 pt-5 sm:pt-6">
                                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                    {approver.levelOrder}
                                  </div>
                                </div>

                                {/* Approver Selection */}
                                <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-start">
                                  <div className="flex-1 relative z-50">
                                    <FieldLabel>Approver</FieldLabel>
                                    <div className="mt-1" />
                                    <SearchableUserSelect
                                      users={users}
                                      value={approver.approverUserId}
                                      onChange={(userId) =>
                                        updateManualApprover(
                                          approver.id,
                                          'approverUserId',
                                          userId || ''
                                        )
                                      }
                                      placeholder="Select approver…"
                                      disabled={false}
                                      className="w-full"
                                    />
                                  </div>

                                  <div className="w-full sm:w-24">
                                    <FieldLabel>Order</FieldLabel>
                                    <input
                                      type="number"
                                      min={1}
                                      value={approver.levelOrder}
                                      onChange={(event) =>
                                        updateManualApprover(
                                          approver.id,
                                          'levelOrder',
                                          Number(event.target.value) || 1
                                        )
                                      }
                                      className={`${detailPage.fieldInput} mt-1 text-center`}
                                    />
                                  </div>
                                </div>

                                {/* Remove Button */}
                                <button
                                  type="button"
                                  onClick={() => removeManualApprover(approver.id)}
                                  className="self-start rounded-md px-2 py-1.5 text-xs font-medium text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 sm:mt-5 dark:hover:bg-rose-900/20 dark:hover:text-rose-400"
                                  title="Remove this approver"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                )}
                </>
                )}
                </Disclosure>

                <SectionDivider />

                {/* Checklist — create: local list; edit: live ChecklistCard like Task Detail */}
                {isEdit && taskId ? (
                  <div ref={sectionRef('execution')} className="scroll-mt-28 pt-5 pb-6">
                    <ChecklistCard
                      taskId={taskId}
                      canEdit
                      users={users}
                      onItemsChange={refreshEditChecklistCount}
                    />
                  </div>
                ) : !isEdit ? (
                <>
                <div ref={sectionRef('execution')} className="scroll-mt-28 pt-5 pb-6">
                  <SectionLabel className="mb-3">
                    Checklist
                    {checklistItems.length > 0 && (
                      <span className="ml-1 font-normal normal-case tabular-nums text-slate-400">
                        ({checklistItems.length})
                      </span>
                    )}
                  </SectionLabel>

                  <div className="space-y-0.5">
                    {checklistItems.length === 0 ? (
                      <div className="py-1">
                        <p className="text-sm text-slate-400 dark:text-slate-500">No checklist yet</p>
                        {!checklistAddRowOpen && (
                          <button
                            type="button"
                            onClick={() => setChecklistAddRowOpen(true)}
                            className="mt-1 text-sm font-medium text-indigo-600 transition hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-200"
                          >
                            + Add first checklist item
                          </button>
                        )}
                      </div>
                    ) : (
                      checklistItems.map((item, index) => (
                        <div
                          key={index}
                          className="group flex items-center gap-2.5 rounded-md px-2 py-2 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <span className="h-4 w-4 flex-shrink-0 rounded border border-slate-300 dark:border-slate-600" />
                          {editingIndex === index ? (
                            <div className="flex min-w-0 flex-1 items-center gap-2">
                              <input
                                type="text"
                                value={editingTitle}
                                onChange={(e) => setEditingTitle(e.target.value)}
                                className="min-w-0 flex-1 rounded border border-slate-300 px-2 py-1 text-sm focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400/30 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveEdit(index);
                                  if (e.key === 'Escape') handleCancelEdit();
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(index)}
                                className="text-xs font-medium text-indigo-600 transition hover:text-indigo-800 dark:text-indigo-400"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelEdit}
                                className="text-xs font-medium text-slate-500 transition hover:text-slate-700 dark:text-slate-400"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <>
                              <span className="min-w-0 flex-1 text-sm leading-snug text-slate-700 dark:text-slate-300">
                                {item.title}
                              </span>
                              {item.assigneeId && (
                                <span className="max-w-[80px] flex-shrink-0 truncate text-[11px] font-normal text-slate-400 dark:text-slate-500">
                                  {users.find((u) => u.id === item.assigneeId)?.name?.split(' ')[0] || '—'}
                                </span>
                              )}
                              <div className="flex flex-shrink-0 items-center gap-0.5 opacity-0 transition-all group-hover:opacity-100">
                                <button
                                  type="button"
                                  onClick={() => handleStartEdit(index)}
                                  className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-300"
                                  title="Edit"
                                >
                                  <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                  </svg>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeChecklistItem(index)}
                                  className="rounded p-1 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-900/20"
                                  title="Delete"
                                >
                                  <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  <div className="mt-2">
                    {checklistAddRowOpen ? (
                      <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50/50 px-2 py-2 dark:border-slate-700/50 dark:bg-slate-800/30">
                        <svg className="h-3.5 w-3.5 flex-shrink-0 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        <input
                          type="text"
                          value={newChecklistTitle}
                          onChange={(e) => setNewChecklistTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newChecklistTitle.trim()) {
                              e.preventDefault();
                              addChecklistItem();
                            }
                            if (e.key === 'Escape') {
                              setChecklistAddRowOpen(false);
                              setNewChecklistTitle('');
                              setNewChecklistAssigneeId('');
                            }
                          }}
                          placeholder="Add checklist item…"
                          className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none dark:text-slate-300 dark:placeholder:text-slate-500"
                          autoFocus
                        />
                        <div className="w-32 flex-shrink-0">
                          <SearchableUserSelect
                            users={users}
                            value={newChecklistAssigneeId || null}
                            onChange={(userId) => setNewChecklistAssigneeId(userId || '')}
                            placeholder="Assign"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={addChecklistItem}
                          disabled={!newChecklistTitle.trim()}
                          className="flex-shrink-0 rounded bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setChecklistAddRowOpen(false);
                            setNewChecklistTitle('');
                            setNewChecklistAssigneeId('');
                          }}
                          className="flex-shrink-0 text-xs text-slate-400 transition hover:text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : checklistItems.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setChecklistAddRowOpen(true)}
                        className="flex items-center gap-1.5 py-1 text-[11px] font-medium text-slate-400 transition hover:text-slate-600 dark:hover:text-slate-300"
                      >
                        <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        Add checklist item
                      </button>
                    ) : null}
                  </div>
                </div>

                <SectionDivider />

                <Disclosure
                  label="Attachments & Kick-off"
                  open={executionOpen}
                  onToggle={() => setExecutionOpen((v) => !v)}
                >
                    <div className="space-y-8">
                    <div>
                    <p className={detailPage.sectionLabel}>Attachments</p>
                    <div
              onDragOver={(event) => event.preventDefault()}
              onDrop={handleDrop}
              className="mt-2 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 px-4 py-10 text-center transition hover:border-cyan-300 dark:border-slate-700 dark:bg-slate-900/40"
            >
              <svg
                className="h-10 w-10 text-indigo-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 7v4a1 1 0 001 1h16a1 1 0 001-1V7m-4 10H8m8-10l-4-4m0 0L8 7m4-4v16"
                />
              </svg>
              <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                Drag and drop files here, or
                <label className="ml-1 cursor-pointer text-indigo-600 underline decoration-dashed hover:text-indigo-700 dark:text-indigo-400">
                  browse
                  <input
                    type="file"
                    multiple
                    onChange={handleFileInputChange}
                    className="hidden"
                  />
                </label>
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                PDF, DOCX, XLSX, PNG, JPG up to 1 MB each
              </p>
              {attachmentsError && (
                <p className="mt-2 text-xs text-red-600">{attachmentsError}</p>
              )}
            </div>

            {selectedFiles.length > 0 && (
              <ul className="mt-4 space-y-2">
                {selectedFiles.map((file, index) => (
                  <li
                    key={`${file.name}-${index}`}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    <div className="flex items-center gap-3">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300">
                        {file.name.split('.').pop()?.toUpperCase()}
                      </span>
                      <div>
                        <p className="font-medium text-slate-700 dark:text-slate-200">{file.name}</p>
                        <p className="text-xs text-slate-400">
                          {(file.size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
                    </div>

                    <div>
                    <p className={detailPage.sectionLabel}>Kick-off Comment</p>
                    <textarea
                        value={initialComment}
                        onChange={(event) => setInitialComment(event.target.value)}
                        rows={3}
                        placeholder="Leave a note for the assignee or approvers…"
                        className={`${detailPage.fieldTextarea} mt-2`}
                    />
                    </div>
                    </div>
                </Disclosure>
                </>
                ) : null}
        </form>
    );
};
