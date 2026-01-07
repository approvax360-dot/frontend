import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import subtaskAPI from '../services/subtaskApi';
import SearchableUserSelect from '../components/SearchableUserSelect';
import SubtaskChecklistCard from '../components/subtasks/SubtaskChecklistCard';
import { calculateDueDate, DEFAULT_WORKING_DAYS_SETTINGS, OrganizationWorkingDaysSettings } from '../utils/workingDaysCalculator';
import { format } from 'date-fns';

interface User {
  id: string;
  name: string;
  email: string;
}

interface DependencyForm {
  id?: string;
  dependsOnId: string;
  type: 'finish_to_start' | 'start_to_start';
}

const SubtaskEditPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  
  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState<string>('');
  const [priority, setPriority] = useState<string>('medium');
  const [startDate, setStartDate] = useState<string>('');
  const [duration, setDuration] = useState<number>(1);
  const [calculatedDueDate, setCalculatedDueDate] = useState<Date | null>(null);
  
  // Checklist state - no longer needed as SubtaskChecklistCard handles it
  
  // Dependency state
  const [dependencies, setDependencies] = useState<DependencyForm[]>([]);
  const [availableSubtasks, setAvailableSubtasks] = useState<any[]>([]);
  const [selectedDependencySubtask, setSelectedDependencySubtask] = useState('');
  const [selectedDependencyType, setSelectedDependencyType] = useState<'finish_to_start' | 'start_to_start'>('finish_to_start');
  
  // Other state
  const [users, setUsers] = useState<User[]>([]);
  const [parentTask, setParentTask] = useState<any>(null);
  const [subtask, setSubtask] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [workingDaysSettings, setWorkingDaysSettings] = useState<OrganizationWorkingDaysSettings>(DEFAULT_WORKING_DAYS_SETTINGS);

  // Fetch data on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        
        // Fetch subtask details
        const subtaskResponse = await subtaskAPI.getById(id!);
        const subtaskData = subtaskResponse.data;
        setSubtask(subtaskData);
        
        // Populate form with existing data
        setTitle(subtaskData.title || '');
        setDescription(subtaskData.description || '');
        setAssigneeId(subtaskData.assigneeId || '');
        setPriority(subtaskData.priority || 'medium');
        setStartDate(subtaskData.startDate ? subtaskData.startDate.split('T')[0] : '');
        
        // Convert estimatedHours to days (hours / 8)
        const estimatedDays = subtaskData.estimatedHours ? Math.round((subtaskData.estimatedHours / 8) * 10) / 10 : 1;
        setDuration(estimatedDays);
        
        // Calculate due date if start date exists
        if (subtaskData.startDate && estimatedDays > 0) {
          const start = new Date(subtaskData.startDate);
          const due = calculateDueDate(start, estimatedDays, workingDaysSettings);
          setCalculatedDueDate(due);
        } else if (subtaskData.dueDate) {
          setCalculatedDueDate(new Date(subtaskData.dueDate));
        }
        
        // Fetch parent task
        if (subtaskData.parentTaskId) {
          const taskResponse = await api.get(`/tasks/${subtaskData.parentTaskId}`);
          setParentTask(taskResponse.data);
          
          // Fetch existing subtasks for dependencies (exclude current subtask)
          const subtasksResponse = await subtaskAPI.getByParent(subtaskData.parentTaskId);
          setAvailableSubtasks((subtasksResponse.data || []).filter((s: any) => s.id !== id));
        }
        
        // Fetch existing dependencies
        if (subtaskData.blockedBy) {
          const deps = subtaskData.blockedBy.map((dep: any) => ({
            id: dep.id,
            dependsOnId: dep.dependsOnId,
            type: dep.type || 'finish_to_start'
          }));
          setDependencies(deps);
        }
        
        // Fetch users
        const usersResponse = await api.get('/users');
        setUsers(usersResponse.data);
        
        // TODO: Fetch organization working days settings
        // For now, use defaults
        setWorkingDaysSettings(DEFAULT_WORKING_DAYS_SETTINGS);
        
      } catch (error: any) {
        console.error('Failed to load data:', error);
        alert('Failed to load page data');
        navigate(`/subtasks/${id}`);
      } finally {
        setLoading(false);
      }
    };
    
    if (id) {
      fetchData();
    }
  }, [id]);

  // Auto-calculate due date when start date or duration changes
  useEffect(() => {
    if (startDate && duration > 0) {
      try {
        const start = new Date(startDate);
        const due = calculateDueDate(start, duration, workingDaysSettings);
        setCalculatedDueDate(due);
      } catch (error) {
        console.error('Error calculating due date:', error);
        setCalculatedDueDate(null);
      }
    } else {
      setCalculatedDueDate(null);
    }
  }, [startDate, duration, workingDaysSettings]);

  // Add dependency
  const handleAddDependency = () => {
    if (!selectedDependencySubtask) return;
    
    // Check if dependency already exists
    const exists = dependencies.some(d => d.dependsOnId === selectedDependencySubtask);
    if (exists) {
      alert('This dependency already exists');
      return;
    }
    
    setDependencies([
      ...dependencies,
      {
        dependsOnId: selectedDependencySubtask,
        type: selectedDependencyType
      }
    ]);
    
    setSelectedDependencySubtask('');
  };

  // Remove dependency
  const handleRemoveDependency = async (index: number) => {
    const dep = dependencies[index];
    
    // If dependency has an ID, it exists on the server - delete it
    if (dep.id) {
      try {
        await subtaskAPI.removeDependency(id!, dep.id);
      } catch (error) {
        console.error('Failed to remove dependency:', error);
        alert('Failed to remove dependency');
        return;
      }
    }
    
    // Remove from local state
    setDependencies(dependencies.filter((_, i) => i !== index));
  };

  // Submit form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (!title.trim()) {
      alert('Please enter a title');
      return;
    }
    
    if (!startDate) {
      alert('Please select a start date');
      return;
    }
    
    if (!duration || duration <= 0) {
      alert('Please enter a valid duration (greater than 0)');
      return;
    }
    
    if (!calculatedDueDate) {
      alert('Unable to calculate due date. Please check your inputs.');
      return;
    }
    
    // Validate due date against parent task
    if (parentTask?.dueDate) {
      const parentDue = new Date(parentTask.dueDate);
      if (calculatedDueDate > parentDue) {
        alert('Subtask due date cannot be later than parent task due date');
        return;
      }
    }
    
    try {
      setSubmitting(true);
      
      // Update subtask
      const subtaskData = {
        title: title.trim(),
        description: description.trim() || undefined,
        assigneeId: assigneeId || undefined,
        priority,
        startDate,
        dueDate: calculatedDueDate.toISOString().split('T')[0],
        estimatedHours: duration * 8 // Convert days to hours (8 hours per day)
      };
      
      await subtaskAPI.update(id!, subtaskData);
      
      // Note: Checklist items are managed by SubtaskChecklistCard component
      // No need to update them here as the component handles CRUD operations directly
      
      // Update dependencies
      const existingDependencyIds = new Set(dependencies.filter(dep => dep.id).map(dep => dep.id!));
      
      // Fetch current dependencies to find dependencies to delete
      const currentSubtaskResponse = await subtaskAPI.getById(id!);
      const currentDependencies = currentSubtaskResponse.data?.blockedBy || [];
      const depsToDelete = currentDependencies.filter((dep: any) => !existingDependencyIds.has(dep.id));
      
      // Delete removed dependencies
      for (const dep of depsToDelete) {
        try {
          await subtaskAPI.removeDependency(id!, dep.id);
        } catch (error) {
          console.error('Failed to remove dependency:', error);
        }
      }
      
      // Add new dependencies
      for (const dep of dependencies) {
        if (!dep.id) {
          // Create new dependency
          try {
            await subtaskAPI.addDependency(id!, {
              dependsOnId: dep.dependsOnId,
              type: dep.type
            });
          } catch (error) {
            console.error('Failed to create dependency:', error);
          }
        }
      }
      
      // Navigate to subtask detail page
      navigate(`/subtasks/${id}`);
    } catch (error: any) {
      console.error('Failed to update subtask:', error);
      alert(error.response?.data?.error || 'Failed to update subtask');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
          <p className="text-sm text-slate-500 dark:text-slate-300">Loading...</p>
        </div>
      </div>
    );
  }

  if (!subtask || !parentTask) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="text-center">
          <p className="text-red-600 dark:text-red-400">Subtask not found</p>
          <button
            onClick={() => navigate('/workspace')}
            className="mt-4 text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
          >
            Go back to tasks
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col bg-slate-50 dark:bg-slate-900">
      {/* Header */}
      <header className="fixed top-[68px] left-0 lg:left-[256px] right-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-6 py-3">
          <div className="flex-1 min-w-0">
            <nav className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
              <button
                onClick={() => navigate('/workspace')}
                className="hover:text-slate-900 dark:hover:text-slate-200 transition font-medium"
              >
                Tasks
              </button>
              <span className="text-slate-400 dark:text-slate-500">/</span>
              <button
                onClick={() => navigate(`/tasks/${parentTask.id}`)}
                className="hover:text-slate-900 dark:hover:text-slate-200 transition truncate max-w-[200px] font-medium"
                title={parentTask.title}
              >
                {parentTask.title}
              </button>
              <span className="text-slate-400 dark:text-slate-500">/</span>
              <button
                onClick={() => navigate(`/subtasks/${id}`)}
                className="hover:text-slate-900 dark:hover:text-slate-200 transition truncate max-w-[200px] font-medium"
                title={subtask.title}
              >
                {subtask.title}
              </button>
              <span className="text-slate-400 dark:text-slate-500">/</span>
              <span className="text-lg text-slate-900 dark:text-slate-100 font-semibold">
                Edit
              </span>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(`/subtasks/${id}`)}
              className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="subtask-edit-form"
              disabled={submitting || !calculatedDueDate}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting && (
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              )}
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 pt-[124px] pb-6 space-y-6">
        <form id="subtask-edit-form" onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <header className="border-b border-slate-100 px-6 py-4 dark:border-slate-700">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Basic Information</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Update essential details about the subtask
              </p>
            </header>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter subtask title..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what needs to be done..."
                  rows={4}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
                />
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Assignee
                  </label>
                  <SearchableUserSelect
                    users={users}
                    value={assigneeId || null}
                    onChange={(userId) => setAssigneeId(userId || '')}
                    placeholder="Select assignee..."
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>
            </div>
          </section>

          {/* Schedule & Duration */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <header className="border-b border-slate-100 px-6 py-4 dark:border-slate-700">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Schedule & Duration</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Define when the work starts and how long it will take (in working days)
              </p>
            </header>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Start Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    min={parentTask?.startDate ? parentTask.startDate.split('T')[0] : undefined}
                    max={parentTask?.dueDate ? parentTask.dueDate.split('T')[0] : undefined}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Duration (working days) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={duration}
                    onChange={(e) => setDuration(parseFloat(e.target.value) || 0)}
                    min="0.1"
                    step="0.1"
                    placeholder="e.g., 5"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    required
                  />
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Number of working days needed to complete
                  </p>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Calculated Due Date
                  </label>
                  <div className="flex items-center h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900/50">
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {calculatedDueDate ? format(calculatedDueDate, 'MMM dd, yyyy') : '—'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Auto-calculated based on working days
                  </p>
                </div>
              </div>
              
              {parentTask?.dueDate && calculatedDueDate && calculatedDueDate > new Date(parentTask.dueDate) && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-900/20">
                  <p className="text-sm text-amber-800 dark:text-amber-200">
                    ⚠️ Warning: Calculated due date is after parent task due date ({format(new Date(parentTask.dueDate), 'MMM dd, yyyy')})
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Checklist */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <header className="border-b border-slate-100 px-6 py-4 dark:border-slate-700">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Checklist</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Break down the subtask into smaller action items
              </p>
            </header>
            <div className="p-6">
              <SubtaskChecklistCard
                subtaskId={id!}
                canEdit={true}
                users={users}
                subtaskCreatorId={subtask?.createdById}
                onItemsChange={async () => {
                  // Refresh is handled by the component itself
                }}
              />
            </div>
          </section>

          {/* Dependencies */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <header className="border-b border-slate-100 px-6 py-4 dark:border-slate-700">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Dependencies</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Define which subtasks must be completed before this one can start
              </p>
            </header>
            <div className="p-6 space-y-4">
              {/* Dependencies List */}
              {dependencies.length > 0 && (
                <div className="space-y-2">
                  {dependencies.map((dep, index) => {
                    const subtask = availableSubtasks.find(s => s.id === dep.dependsOnId);
                    return (
                      <div key={dep.id || index} className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-700 p-3">
                        <div className="flex-1">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {subtask?.title || 'Unknown subtask'}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Type: {dep.type === 'finish_to_start' ? 'Finish-to-Start (FS)' : 'Start-to-Start (SS)'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveDependency(index)}
                          className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                        >
                          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              
              {/* Add Dependency Form */}
              {availableSubtasks.length > 0 ? (
                <div className="space-y-3 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 p-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <select
                      value={selectedDependencySubtask}
                      onChange={(e) => setSelectedDependencySubtask(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option value="">Select a subtask...</option>
                      {availableSubtasks.map((subtask) => (
                        <option key={subtask.id} value={subtask.id}>
                          {subtask.title}
                        </option>
                      ))}
                    </select>
                    
                    <select
                      value={selectedDependencyType}
                      onChange={(e) => setSelectedDependencyType(e.target.value as 'finish_to_start' | 'start_to_start')}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option value="finish_to_start">Finish-to-Start (FS)</option>
                      <option value="start_to_start">Start-to-Start (SS)</option>
                    </select>
                  </div>
                  
                  <button
                    type="button"
                    onClick={handleAddDependency}
                    disabled={!selectedDependencySubtask}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Add Dependency
                  </button>
                </div>
              ) : (
                <div className="text-center py-8 text-sm text-slate-500 dark:text-slate-400">
                  No other subtasks available yet. Create other subtasks first to add dependencies.
                </div>
              )}
            </div>
          </section>
        </form>
      </main>
    </div>
  );
};

export default SubtaskEditPage;



