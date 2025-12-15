import { useEffect, useMemo, useState, useRef } from 'react';
import api from '../../services/api';
import { TASK_FLAGS, type TaskFlag } from '../../types/task';
import { useProjectStore } from '../../stores/projectStore';
import ModernCalendar from '../shared/ModernCalendar';
import { format } from 'date-fns';
import SearchableUserSelect from '../SearchableUserSelect';
import PriorityFlagDropdown from '../PriorityFlagDropdown';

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

// ... (Keep SectionCard here for now, could be moved to shared components)
const SectionCard = ({
    title,
    subtitle,
    children,
  }: {
    title: string;
    subtitle?: string;
    children: React.ReactNode;
  }) => (
    <section className="rounded-2xl border border-slate-200/60 bg-white/95 shadow-sm backdrop-blur-sm transition-shadow duration-200 hover:shadow-md dark:border-slate-700/60 dark:bg-slate-800/60">
      <header className="border-b border-slate-100 px-4 py-3 sm:px-6 sm:py-4 dark:border-slate-700/80">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
        {subtitle && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        )}
      </header>
      <div className="px-4 py-5 sm:px-6 sm:py-6">{children}</div>
    </section>
);

// Reusable Task Form Component
interface TaskFormProps {
    initialData?: Partial<TaskFormData>;
    onSubmit: (payload: any, files: File[], initialComment: string, checklistItems: Array<{ title: string; assigneeId: string }>) => Promise<void>;
    isSubmitting: boolean;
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

export const TaskForm: React.FC<TaskFormProps> = ({ initialData, onSubmit, isSubmitting }) => {
    const { selectedProjectId, selectedFolderId } = useProjectStore();
    const [users, setUsers] = useState<User[]>([]);
    const [departments, setDepartments] = useState<Department[]>([]);
    const [projects, setProjects] = useState<Array<{ id: string; name: string; color?: string; isArchived?: boolean }>>([]);
    const [folders, setFolders] = useState<Array<{ id: string; name: string; projectId: string; color?: string }>>([]);
    const [approvalTemplates, setApprovalTemplates] = useState<Array<{ id: string; name: string; isActive: boolean; stages?: Array<{ levelOrder: number; approverType: string; approverValue: string }> }>>([]);
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
    const [manualApprovers, setManualApprovers] = useState<ManualApprover[]>([]);
    const [attachmentsError, setAttachmentsError] = useState<string | null>(null);
    const [initialComment, setInitialComment] = useState('');
    const [checklistItems, setChecklistItems] = useState<Array<{ title: string; assigneeId: string }>>([]);
    const [newChecklistTitle, setNewChecklistTitle] = useState('');
    const [newChecklistAssigneeId, setNewChecklistAssigneeId] = useState('');
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [editingTitle, setEditingTitle] = useState('');

    const [formData, setFormData] = useState<TaskFormData>({
        title: '',
        description: '',
        assigneeId: '',
        departmentId: '',
        amount: '',
        startDate: null,
        dueDate: null,
        approvalType: '360',
        approvalTemplateId: '',
        priorityFlag: 'NONE',
        priorityNotes: '',
        projectId: '',
        folderId: '',
        ...initialData,
      });
    
      const [recurrence, setRecurrence] = useState({
        type: 'none' as RecurrenceType,
        interval: 1,
        weekdays: [] as string[],
        monthlyDay: 1,
        ends: 'never' as RecurrenceEnds,
        endDate: null as Date | null,
        occurrences: 10,
        durationDays: undefined as number | undefined, // Task completion duration in days
      });

      const [reminder, setReminder] = useState({
        type: 'none' as 'none' | 'daily' | 'weekly' | 'monthly',
        frequency: 1,
        startDate: null as Date | null,
        endDate: null as Date | null,
        weekdays: [] as string[],
        monthlyDay: 1,
      });

      // Refs for click-outside detection
      const recurrenceRef = useRef<HTMLDivElement>(null);
      const reminderRef = useRef<HTMLDivElement>(null);

      const isMobile = useMemo(() => {
        if (typeof window === 'undefined') return false;
        return window.matchMedia('(max-width: 768px)').matches;
      }, []);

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
                if (orgRes.data?.defaultApprovalType && !initialData?.approvalType) {
                    setFormData(prev => ({
                        ...prev,
                        approvalType: orgRes.data.defaultApprovalType,
                    }));
                }
            } catch (error) {
                console.error('Failed to load users/departments/projects', error);
                alert('Failed to load data. Please refresh.');
            }
        };
        fetchData();
    }, []);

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
                                   reminder.startDate !== null ||
                                   reminder.endDate !== null;
                    if (!hasData) {
                        setReminder({
                            type: 'none',
                            frequency: 1,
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

    const buildReminderRule = () => {
        if (reminder.type === 'none') return null;
        
        const rule: any = {};
        
        if (reminder.type === 'weekly' && reminder.weekdays.length > 0) {
            rule.weekdays = reminder.weekdays;
        }
        
        if (reminder.type === 'monthly') {
            rule.monthlyDay = reminder.monthlyDay;
        }
        
        return Object.keys(rule).length > 0 ? JSON.stringify(rule) : null;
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

    const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        
        // Validation for required fields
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
        
        const payload: any = {
            title: formData.title.trim(),
            description: formData.description.trim() || null,
            assigneeId: formData.assigneeId || null,
            departmentId: formData.departmentId || null,
            amount: formData.amount ? parseFloat(formData.amount) : null,
            approvalType: formData.approvalType,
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
            reminderRule: buildReminderRule(),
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

        await onSubmit(payload, selectedFiles, initialComment, checklistItems);
    };

    return (
        <form
            id="task-create-form"
            onSubmit={handleFormSubmit}
            className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 pt-[128px] py-6 sm:px-6 lg:flex-row"
        >
            <div className="flex min-w-0 flex-1 flex-col gap-6 pb-24 lg:pb-0">
                <SectionCard title="Task Details" subtitle="Core information about this work item">
                    {/* ... JSX for task details from TaskCreateNew.tsx ... */}
                    {/* This will be a large block of JSX */}
                    <div className="space-y-5">
              <div>
                <label htmlFor="title" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Title <span className="text-rose-500">*</span>
                </label>
                <input
                  id="title"
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  required
                  maxLength={200}
                  placeholder="e.g., Review vendor invoice #453"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 transition-all duration-150 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-400"
                  aria-required="true"
                  aria-describedby="title-help"
                />
                <p id="title-help" className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Give your task a clear, short identity. Max 200 characters.
                </p>
              </div>

              <div>
                <label htmlFor="description" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  rows={5}
                  placeholder="Share context, goals, and expectations. Markdown supported."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 transition-all duration-150 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-400"
                  aria-describedby="description-help"
                />
                <p id="description-help" className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Add details, background, or requirements. Supports <strong>**bold**</strong> and <em>*italic*</em>.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {/* Department first (swapped position) */}
                <div className="relative z-50">
                  <label htmlFor="departmentId" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Department
                  </label>
                  <select
                    id="departmentId"
                    name="departmentId"
                    value={formData.departmentId}
                    onChange={handleInputChange}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-all duration-150 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-400"
                  >
                    <option value="">Select department…</option>
                    {departments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Assign To second (swapped position) */}
                <div className="relative z-[100]">
                  <label htmlFor="assigneeId" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Assign To <span className="text-rose-500">*</span>
                  </label>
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
                    className="mt-1.5"
                  />
                  {filteredAssignees.length === 0 && formData.departmentId && (
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      No users available in selected department
                    </p>
                  )}
                </div>

                <div className="relative z-50">
                  <label htmlFor="projectId" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Project <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="projectId"
                    name="projectId"
                    value={formData.projectId}
                    onChange={handleInputChange}
                    required
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-all duration-150 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-400"
                  >
                    <option value="">Select project…</option>
                    {projects.filter(p => !p.isArchived).map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="relative z-50">
                  <label htmlFor="folderId" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Folder
                  </label>
                  <select
                    id="folderId"
                    name="folderId"
                    value={formData.folderId}
                    onChange={handleInputChange}
                    disabled={!formData.projectId}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-all duration-150 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
                  >
                    <option value="">
                      {formData.projectId ? 'Select folder…' : 'Select a project first'}
                    </option>
                    {filteredFolders.map((folder) => (
                      <option key={folder.id} value={folder.id}>
                        {folder.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Date Range and Priority Flag in a single row */}
                <div className="sm:col-span-2">
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8">
                    {/* Date Range */}
                    <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Date Range
                  </label>
                      <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2">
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
                      <label htmlFor="priorityFlag" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                        Priority Flag
                      </label>
                      <div className="mt-1.5">
                        <PriorityFlagDropdown
                          value={formData.priorityFlag as TaskFlag}
                          onChange={(flag) => setFormData(prev => ({ ...prev, priorityFlag: flag }))}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Recurrence & Reminder Configuration */}
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-2">
                    Recurrence & Reminder
                  </label>
                  
                  {/* Buttons Row - Show when both are 'none' */}
                  {recurrence.type === 'none' && reminder.type === 'none' && (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setReminder((prev) => ({ ...prev, type: 'none' }));
                          setRecurrence((prev) => ({ ...prev, type: 'daily' }));
                        }}
                        className="inline-flex items-center gap-2 rounded-lg border border-indigo-300 bg-white px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50 transition focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-indigo-700 dark:bg-slate-900 dark:text-indigo-400 dark:hover:bg-indigo-900/20"
                      >
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 4v16m8-8H4"
                          />
                        </svg>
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
                        className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-4 py-2 text-sm font-medium text-amber-700 hover:bg-amber-50 transition focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-400 dark:hover:bg-amber-900/20"
                      >
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 4v16m8-8H4"
                          />
                        </svg>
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
                    {recurrence.type !== 'none' && (
                      <>
                        {/* Repeat every, Task Completion Duration, and Day of month in same row */}
                        <div className={`grid grid-cols-1 gap-4 ${recurrence.type === 'monthly' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
                          <div>
                            <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">
                              Repeat every
                            </label>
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
                                  <label className={`block text-sm font-medium ${isRequired ? 'text-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-300'}`}>
                              Task Completion Duration
                                    {isRequired && (
                                <span className="text-red-500 ml-1">*</span>
                              )}
                            </label>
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
                              <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">
                                Day of month
                              </label>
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
                              On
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
                          <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-2">
                            Recurrence ends
                          </label>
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
                              <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                                End date
                              </label>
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
                              <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                                Number of occurrences
                              </label>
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
                    )}
                  </div>
                  )}

                  {/* Reminder Form */}
                  {reminder.type !== 'none' && (
                    <div ref={reminderRef} className="mt-2 space-y-3 rounded-lg border border-amber-200 bg-amber-50/50 p-3 dark:border-amber-800 dark:bg-amber-900/20">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-medium text-amber-900 dark:text-amber-200">
                          Reminder Settings
                        </h4>
                        <button
                          type="button"
                          onClick={() => {
                            setReminder({
                              type: 'none',
                              frequency: 1,
                              startDate: null,
                              endDate: null,
                              weekdays: [],
                              monthlyDay: 1,
                            });
                          }}
                          className="text-amber-600 hover:text-amber-700 dark:text-amber-400"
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
                        <label className="block text-xs font-medium text-amber-900 dark:text-amber-200 mb-1.5">
                          Frequency
                        </label>
                        <select
                          value={reminder.type}
                          onChange={(e) => setReminder((prev) => ({ 
                            ...prev, 
                            type: e.target.value as any 
                          }))}
                          className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-amber-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          <option value="none">No reminders</option>
                          <option value="daily">Daily</option>
                          <option value="weekly">Weekly</option>
                          <option value="monthly">Monthly</option>
                        </select>
                      </div>
                      {reminder.type !== 'none' && (
                        <>
                          {reminder.type === 'daily' && (
                            <div>
                              <label className="block text-xs font-medium text-amber-900 dark:text-amber-200 mb-1.5">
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
                                  className="w-20 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-amber-700 dark:bg-slate-900 dark:text-slate-100"
                                />
                                <span className="text-xs text-amber-700 dark:text-amber-300">
                                  day(s)
                                </span>
                              </div>
                            </div>
                          )}

                          {reminder.type === 'weekly' && (
                            <div className="space-y-2">
                              <div className="flex items-end gap-3">
                                <div className="flex-1">
                                  <label className="block text-xs font-medium text-amber-900 dark:text-amber-200 mb-1.5">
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
                                      className="w-20 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-amber-700 dark:bg-slate-900 dark:text-slate-100"
                                    />
                                    <span className="text-xs text-amber-700 dark:text-amber-300">
                                      week(s)
                                    </span>
                                  </div>
                                </div>
                                <div className="flex-1">
                                  <label className="block text-xs font-medium text-amber-900 dark:text-amber-200 mb-1.5">
                                    On days
                                  </label>
                                  <div className="flex flex-wrap gap-1.5">
                                    {WEEKDAYS.map((day) => {
                                      const active = reminder.weekdays.includes(day.value);
                                      return (
                                        <button
                                          key={day.value}
                                          type="button"
                                          onClick={() => toggleReminderWeekday(day.value)}
                                          className={`rounded-full border px-2.5 py-1 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-amber-200 ${
                                            active
                                              ? 'border-amber-500 bg-amber-50 text-amber-700 dark:border-amber-400 dark:bg-amber-900/30 dark:text-amber-300'
                                              : 'border-slate-200 bg-white text-slate-600 hover:border-amber-300 hover:bg-amber-50/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                                          }`}
                                        >
                                          {day.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}

                          {reminder.type === 'monthly' && (
                            <div className="flex items-end gap-3">
                              <div className="flex-1">
                                <label className="block text-xs font-medium text-amber-900 dark:text-amber-200 mb-1.5">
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
                                    className="w-20 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-amber-700 dark:bg-slate-900 dark:text-slate-100"
                                  />
                                  <span className="text-xs text-amber-700 dark:text-amber-300">
                                    month(s)
                                  </span>
                                </div>
                              </div>
                              <div className="flex-1">
                                <label className="block text-xs font-medium text-amber-900 dark:text-amber-200 mb-1.5">
                                  Day of month
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={31}
                                  value={reminder.monthlyDay}
                                  onChange={(e) =>
                                    setReminder((prev) => ({
                                      ...prev,
                                      monthlyDay: Math.min(Math.max(Number(e.target.value) || 1, 1), 31),
                                    }))
                                  }
                                  className="w-24 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-amber-700 dark:bg-slate-900 dark:text-slate-100"
                                />
                              </div>
                            </div>
                          )}
                          
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-xs font-medium text-amber-900 dark:text-amber-200 mb-1.5">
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
                              <label className="block text-xs font-medium text-amber-900 dark:text-amber-200 mb-1.5">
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
                      )}
                    </div>
                  )}
                </div>

                {/* Approval Type + Manual Approvers inline */}
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Approval Type
                  </label>
                  <div className="mt-2 space-y-2.5">
                    {/* 360 Approval Option */}
                    <label className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition-all duration-150 ${
                      formData.approvalType === '360'
                        ? 'border-violet-500 bg-violet-50/60 shadow-sm dark:border-violet-400 dark:bg-violet-900/20'
                        : 'border-slate-200 bg-white hover:border-violet-300 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-violet-600'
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
                        className="mt-0.5 h-4 w-4 flex-shrink-0 border-slate-300 text-violet-600 focus:ring-2 focus:ring-violet-500 focus:ring-offset-2"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            360° Approval
                          </span>
                          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-700 dark:bg-violet-900/50 dark:text-violet-300">
                            Auto
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          Automatically routes approval requests in reverse order of the forward path.
                        </p>
                      </div>
                    </label>

                    {/* Specific Approvers Option */}
                    <label className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition-all duration-150 ${
                      formData.approvalType === 'specific'
                        ? 'border-violet-500 bg-violet-50/60 shadow-sm dark:border-violet-400 dark:bg-violet-900/20'
                        : 'border-slate-200 bg-white hover:border-violet-300 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-violet-600'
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
                        className="mt-0.5 h-4 w-4 flex-shrink-0 border-slate-300 text-violet-600 focus:ring-2 focus:ring-violet-500 focus:ring-offset-2"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            Specific Approvers
                          </span>
                          <span className="rounded-full bg-cyan-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-cyan-700 dark:bg-cyan-900/50 dark:text-cyan-300">
                            Manual
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          Manually select reviewers and define the approval order.
                        </p>
                      </div>
                    </label>

                    {/* Predefined Template Option */}
                    <label className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition-all duration-150 ${
                      formData.approvalType === 'predefined'
                        ? 'border-violet-500 bg-violet-50/60 shadow-sm dark:border-violet-400 dark:bg-violet-900/20'
                        : 'border-slate-200 bg-white hover:border-violet-300 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-violet-600'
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
                        className="mt-0.5 h-4 w-4 flex-shrink-0 border-slate-300 text-violet-600 focus:ring-2 focus:ring-violet-500 focus:ring-offset-2"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            Predefined Template
                          </span>
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300">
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
                      <div className="mt-3 rounded-xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50/60 to-violet-50/40 p-5 shadow-sm dark:border-indigo-800/50 dark:from-indigo-900/20 dark:to-violet-900/20">
                        <div className="flex items-center gap-2 mb-3">
                          <svg className="h-5 w-5 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          <h4 className="text-sm font-bold text-indigo-900 dark:text-indigo-200">
                            Select Approval Template
                          </h4>
                        </div>
                        {approvalTemplates.length === 0 ? (
                          <div className="rounded-lg border-2 border-dashed border-indigo-300 bg-white/50 px-4 py-6 text-center dark:border-indigo-700/50 dark:bg-slate-900/30">
                            <svg className="mx-auto h-10 w-10 text-indigo-400 dark:text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <p className="mt-3 text-sm font-medium text-indigo-900 dark:text-indigo-200">
                              No active templates available
                            </p>
                            <p className="mt-1 text-xs text-indigo-700/80 dark:text-indigo-300/80">
                              Contact your administrator to create approval templates.
                            </p>
                          </div>
                        ) : (
                          <div className="relative z-50">
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                              Choose Template <span className="text-rose-500">*</span>
                            </label>
                            <select
                              name="approvalTemplateId"
                              value={formData.approvalTemplateId}
                              onChange={handleInputChange}
                              required={formData.approvalType === 'predefined'}
                              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-all focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-indigo-400"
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
                              <div className="mt-3 rounded-lg bg-white/60 p-3 dark:bg-slate-800/60">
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
                                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300">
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
                    <label className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition-all duration-150 ${
                      formData.approvalType === 'none'
                        ? 'border-violet-500 bg-violet-50/60 shadow-sm dark:border-violet-400 dark:bg-violet-900/20'
                        : 'border-slate-200 bg-white hover:border-violet-300 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-violet-600'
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
                        className="mt-0.5 h-4 w-4 flex-shrink-0 border-slate-300 text-violet-600 focus:ring-2 focus:ring-violet-500 focus:ring-offset-2"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            No Approval Required
                          </span>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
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
                  <div className="sm:col-span-2 rounded-xl border-2 border-violet-200 bg-gradient-to-br from-violet-50/60 to-indigo-50/40 p-5 shadow-sm dark:border-violet-800/50 dark:from-violet-900/20 dark:to-indigo-900/20">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <svg className="h-5 w-5 text-violet-600 dark:text-violet-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <h4 className="text-sm font-bold text-violet-900 dark:text-violet-200">
                            Approval Chain
                          </h4>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-violet-700/80 dark:text-violet-300/80">
                          Define reviewers in sequence. Lower level numbers are reviewed first.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={addManualApprover}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-all duration-150 hover:bg-violet-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2 dark:bg-violet-500 dark:hover:bg-violet-600"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                        Add Approver
                      </button>
                    </div>

                    <div className="mt-4 space-y-3">
                      {manualApprovers.length === 0 ? (
                        <div className="rounded-xl border-2 border-dashed border-violet-300 bg-white/50 px-4 py-8 text-center dark:border-violet-700/50 dark:bg-slate-900/30">
                          <svg className="mx-auto h-10 w-10 text-violet-400 dark:text-violet-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                          </svg>
                          <p className="mt-3 text-sm font-medium text-violet-900 dark:text-violet-200">
                            No approvers added yet
                          </p>
                          <p className="mt-1 text-xs text-violet-600 dark:text-violet-400">
                            Click "Add Approver" to build your approval chain
                          </p>
                        </div>
                      ) : (
                        <>
                          {/* Approval Chain Preview */}
                          {manualApprovers.length > 0 && (
                            <div className="rounded-lg border border-violet-200 bg-white/70 p-3 backdrop-blur-sm dark:border-violet-700/50 dark:bg-slate-900/50">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                                  Preview
                                </span>
                                <div className="h-px flex-1 bg-gradient-to-r from-violet-300 to-transparent dark:from-violet-700"></div>
                              </div>
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                {[...manualApprovers]
                                  .sort((a, b) => a.levelOrder - b.levelOrder)
                                  .map((approver, index) => {
                                    const user = users.find((u) => u.id === approver.approverUserId);
                                    return (
                                      <div key={approver.id} className="flex items-center gap-2">
                                        <div className="group relative flex items-center gap-2 rounded-full bg-violet-100 px-3 py-1.5 text-xs font-medium text-violet-900 dark:bg-violet-900/40 dark:text-violet-200">
                                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-violet-600 text-[10px] font-bold text-white dark:bg-violet-500">
                                            {approver.levelOrder}
                                          </span>
                                          <span className="max-w-[120px] truncate">
                                            {user ? user.name : 'Select user'}
                                          </span>
                                        </div>
                                        {index < manualApprovers.length - 1 && (
                                          <svg className="h-4 w-4 text-violet-400 dark:text-violet-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
                              className="group rounded-xl border border-violet-200 bg-white p-4 shadow-sm transition-all duration-150 hover:shadow-md dark:border-violet-700/50 dark:bg-slate-900/70"
                            >
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
                                {/* Level Badge */}
                                <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-2">
                                  <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-sm font-bold text-white shadow-md">
                                    {approver.levelOrder}
                                  </div>
                                  <span className="text-xs font-medium text-violet-600 dark:text-violet-400 sm:text-center">
                                    Level {approver.levelOrder}
                                  </span>
                                </div>

                                {/* Approver Selection */}
                                <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-start">
                                  <div className="flex-1 relative z-50">
                                    <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                                      Approver
                                    </label>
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

                                  <div className="w-full sm:w-28">
                                    <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                                      Order
                                    </label>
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
                                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-center text-sm text-slate-900 shadow-sm transition-all duration-150 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-400/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-violet-500"
                                    />
                                  </div>
                                </div>

                                {/* Remove Button */}
                                <button
                                  type="button"
                                  onClick={() => removeManualApprover(approver.id)}
                                  className="inline-flex items-center gap-1.5 self-start rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 shadow-sm transition-all duration-150 hover:border-red-300 hover:bg-red-50 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 dark:border-red-800/50 dark:bg-slate-800 dark:text-red-400 dark:hover:border-red-700 dark:hover:bg-red-900/20"
                                  title="Remove this approver"
                                >
                                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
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
              </div>
            </div>
                </SectionCard>

                <SectionCard title="Checklist" subtitle="Add to-do items for this task">
                    <div className="space-y-4">
                        {/* Progress Bar */}
                        {checklistItems.length > 0 && (
                            <div>
                                <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700">
                                    <div
                                        className="h-2 rounded-full bg-indigo-600 transition-all duration-300"
                                        style={{ width: '0%' }} // Always 0% in creation mode since items aren't completed yet
                                    />
                                </div>
                            </div>
                        )}

                        {/* Checklist Items - Single Line with Assignee */}
                        <div className="space-y-1.5">
                            {checklistItems.length === 0 ? (
                                <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-4">
                                    No checklist items yet. Add one below to get started.
                                </p>
                            ) : (
                                checklistItems.map((item, index) => (
                                    <div
                                        key={index}
                                        className="group flex items-center gap-2 rounded px-2 py-1.5 transition hover:bg-slate-50 dark:hover:bg-slate-900/50"
                                    >
                                        {/* Checkbox (disabled in creation mode) */}
                                        <input
                                            type="checkbox"
                                            disabled
                                            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                        />
                                        
                                        {/* Title - Single Line or Edit Mode */}
                                        {editingIndex === index ? (
                                            <div className="flex items-center gap-2 flex-1">
                                                <input
                                                    type="text"
                                                    value={editingTitle}
                                                    onChange={(e) => setEditingTitle(e.target.value)}
                                                    className="flex-1 rounded border border-slate-300 px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                                                    autoFocus
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') handleSaveEdit(index);
                                                        if (e.key === 'Escape') handleCancelEdit();
                                                    }}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => handleSaveEdit(index)}
                                                    className="rounded px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400"
                                                >
                                                    Save
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={handleCancelEdit}
                                                    className="rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400"
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        ) : (
                                            <>
                                                <span className="flex-1 text-sm text-slate-900 dark:text-slate-100">
                                                    {item.title}
                                                </span>

                                                {/* Assignee Badge - Compact */}
                                                {item.assigneeId && (
                                                    <span className="text-xs px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                                                        {users.find((u) => u.id === item.assigneeId)?.name || '—'}
                                                    </span>
                                                )}

                                                {/* Actions - Only show on hover */}
                                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleStartEdit(index)}
                                                        className="p-1 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                                                        title="Edit"
                                                    >
                                                        <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                        </svg>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => removeChecklistItem(index)}
                                                        className="p-1 text-xs text-rose-400 hover:text-rose-600"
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

                        {/* Add New Item - Single Line Form (always visible) */}
                        <div className="flex items-center gap-2 rounded-lg border border-slate-300 p-2 dark:border-slate-600">
                            <input
                                type="text"
                                value={newChecklistTitle}
                                onChange={(e) => setNewChecklistTitle(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && newChecklistTitle.trim()) {
                                        e.preventDefault();
                                        addChecklistItem();
                                    }
                                }}
                                placeholder="Add checklist item..."
                                className="flex-1 rounded border border-slate-300 px-2 py-1.5 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                            />
                            <div className="w-40">
                                <SearchableUserSelect
                                    users={users}
                                    value={newChecklistAssigneeId || null}
                                    onChange={(userId) => setNewChecklistAssigneeId(userId || '')}
                                    placeholder="Assign (optional)"
                                />
                            </div>
                            <button
                                type="button"
                                onClick={addChecklistItem}
                                disabled={!newChecklistTitle.trim()}
                                className="rounded bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                Add
                            </button>
                        </div>
                    </div>
                </SectionCard>

                <SectionCard title="Attachments & Supporting Docs">
                    {/* ... JSX for attachments from TaskCreateNew.tsx ... */}
                    <div
              onDragOver={(event) => event.preventDefault()}
              onDrop={handleDrop}
              className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white px-4 py-10 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-indigo-400/70"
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
                </SectionCard>

                <SectionCard title="Kick-off Comment (optional)">
                    <textarea
                        value={initialComment}
                        onChange={(event) => setInitialComment(event.target.value)}
                        rows={3}
                        placeholder="Leave a note for the assignee or approvers…"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                </SectionCard>
            </div>

            <aside className="flex w-full flex-shrink-0 flex-col gap-6 lg:w-80">
                <SectionCard title="Summary">
                    {/* ... JSX for summary from TaskCreateNew.tsx ... */}
                    <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
              <li className="flex items-center justify-between">
                <span>Assignee</span>
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {users.find((u) => u.id === formData.assigneeId)?.name || '—'}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>Department</span>
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {departments.find((d) => d.id === formData.departmentId)?.name || '—'}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>Project</span>
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {formData.projectId && formData.projectId !== 'all'
                    ? (projects.find((p) => p.id === formData.projectId)?.name || '—')
                    : '—'}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>Folder</span>
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {folders.find((f) => f.id === formData.folderId)?.name || '—'}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>Start → Due</span>
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {formData.startDate ? format(formData.startDate, 'MMM d') : '—'} → {formData.dueDate ? format(formData.dueDate, 'MMM d') : '—'}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>Priority</span>
                <span className="font-medium text-slate-900 capitalize dark:text-slate-100">
                  {formData.priorityFlag.toLowerCase()}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>Approval</span>
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {formData.approvalType}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>Attachments</span>
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {selectedFiles.length}
                </span>
              </li>
            </ul>
                </SectionCard>

                {!isMobile && selectedFiles.length > 0 && (
                    <SectionCard title="Attachment Preview">
                        <ul className="space-y-2">
                            {selectedFiles.slice(0, 3).map((file, index) => (
                                <li
                                    key={`${file.name}-preview-${index}`}
                                    className="truncate text-sm text-slate-600 dark:text-slate-300"
                                >
                                    • {file.name}
                                </li>
                            ))}
                            {selectedFiles.length > 3 && (
                                <li className="text-xs text-slate-400">
                                    + {selectedFiles.length - 3} more file(s)
                                </li>
                            )}
                        </ul>
                    </SectionCard>
                )}
            </aside>
        </form>
    );
};
