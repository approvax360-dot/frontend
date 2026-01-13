import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import TasksListView from '../components/tasks/TasksListView';
import TasksTableView from '../components/tasks/TasksTableView';
import ColumnsMenu from '../components/tasks/ColumnsMenu';
import { useProjectStore } from '../stores/projectStore';
import { useFilterStore } from '../stores/filterStore';
import api from '../services/api';
import { useSnackbar } from 'notistack';
import ERNEChatCreator from '../components/erne/ERNEChatCreator';

interface TaskFolder {
  id: string;
  name: string;
  projectId: string;
  color?: string;
}

const EagleEyeHome = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { enqueueSnackbar } = useSnackbar();
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<TaskFolder | null>(null);
  const [activeView, setActiveView] = useState<'table' | 'list'>(() => {
    const saved = localStorage.getItem('ee_active_view');
    return (saved === 'list' || saved === 'table') ? (saved as any) : 'table';
  });
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [isERNEOpen, setIsERNEOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const { selectedProjectId, selectedFolderId, getProjectById, selectProject } = useProjectStore();
  const { searchQuery, setSearchQuery } = useFilterStore();
  const selectedProject = selectedProjectId && selectedProjectId !== 'all'
    ? getProjectById(selectedProjectId)
    : null;

  // Fetch folder details when folder is selected
  useEffect(() => {
    const fetchFolder = async () => {
      if (selectedFolderId) {
        try {
          const response = await api.get(`/task-folders/${selectedFolderId}`);
          setSelectedFolder(response.data);
        } catch (error) {
          console.error('Failed to fetch folder:', error);
          setSelectedFolder(null);
        }
      } else {
        setSelectedFolder(null);
      }
    };
    fetchFolder();
  }, [selectedFolderId]);

  // Only set to 'all' on initial mount if no project is selected
  // Don't override user's project selection when they click on a project
  useEffect(() => {
    // Only set default on initial load when no project is selected
    // This ensures "All Tasks" is the default, but doesn't override user selections
    if (location.pathname === '/workspace' && (!selectedProjectId || selectedProjectId === null)) {
      selectProject('all');
    }
  }, []); // Empty deps - only run once on mount, don't interfere with user selections

  const handleCreateTask = () => {
    navigate('/tasks/create');
  };

  const handleOpenERNE = () => {
    setIsERNEOpen(true);
  };

  // Keyboard shortcut: Cmd/Ctrl+K to open ERNE
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsERNEOpen(true);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Get selection color
  const selectionColor = selectedProjectId === 'all' 
    ? '#6366f1' 
    : selectedProject?.color || '#6366f1';

  const handleBreadcrumbClick = (type: 'all' | 'project' | 'folder') => {
    if (type === 'all') {
      selectProject('all');
    } else if (type === 'project' && selectedProjectId && selectedProjectId !== 'all') {
      selectProject(selectedProjectId);
    }
  };

  // Close export menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setShowExportMenu(false);
      }
    };
    
    if (showExportMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showExportMenu]);

  // Export handler
  const handleExport = async () => {
    try {
      setIsExporting(true);
      setShowExportMenu(false);
      const blob = await api.exportTasks();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tasks_export_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      enqueueSnackbar('Tasks exported successfully', { variant: 'success' });
    } catch (error: any) {
      console.error('Export error:', error);
      enqueueSnackbar(error.response?.data?.error || 'Failed to export tasks', { variant: 'error' });
    } finally {
      setIsExporting(false);
    }
  };

  // Import handler
  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setIsImporting(true);
      setShowExportMenu(false);
      const result = await api.importTasks(file);
      enqueueSnackbar(
        `Import completed: ${result.success?.length || 0} successful, ${result.errors?.length || 0} errors`,
        { variant: result.errors?.length > 0 ? 'warning' : 'success', autoHideDuration: 5000 }
      );
      
      if (result.errors && result.errors.length > 0) {
        console.error('Import errors:', result.errors);
      }
      
      // Refresh page to show new tasks
      window.location.reload();
    } catch (error: any) {
      console.error('Import error:', error);
      enqueueSnackbar(error.response?.data?.error || 'Failed to import tasks', { variant: 'error' });
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Template download handler
  const handleDownloadTemplate = async () => {
    try {
      setIsDownloadingTemplate(true);
      setShowExportMenu(false);
      const blob = await api.downloadTaskTemplate();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'task_import_template.xlsx';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      enqueueSnackbar('Template downloaded successfully', { variant: 'success' });
    } catch (error: any) {
      console.error('Download template error:', error);
      enqueueSnackbar(error.response?.data?.error || 'Failed to download template', { variant: 'error' });
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header with Breadcrumb, View Tabs and Actions */}
      <div className="fixed top-[74px] left-0 lg:left-[256px] right-0 z-30 bg-white/95 backdrop-blur-sm dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-700">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3 px-4 py-2 sm:py-3">
          {/* Breadcrumb on Left */}
          <nav className="flex items-center gap-2 flex-shrink-0 w-full sm:w-auto" aria-label="Breadcrumb">
            {selectedProjectId === 'all' ? (
              <div className="flex items-center gap-2">
                <div
                  className="h-3 w-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: selectionColor }}
                />
                <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  All Tasks
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  (showing tasks from all projects)
                </span>
              </div>
            ) : selectedFolderId && selectedProject && selectedFolder ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleBreadcrumbClick('all')}
                  className="text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors"
                >
                  All Tasks
                </button>
                <svg className="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                <button
                  onClick={() => handleBreadcrumbClick('project')}
                  className="flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors"
                >
                  <div
                    className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: selectionColor }}
                  />
                  {selectedProject.name}
                </button>
                <svg className="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                <div className="flex items-center gap-1.5">
                  <div
                    className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: selectedFolder.color || selectionColor }}
                  />
                  <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {selectedFolder.name}
                  </span>
                </div>
              </div>
            ) : selectedProject ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleBreadcrumbClick('all')}
                  className="text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors"
                >
                  All Tasks
                </button>
                <svg className="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                <div className="flex items-center gap-1.5">
                  <div
                    className="h-3 w-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: selectionColor }}
                  />
                  <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {selectedProject.name}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <div
                  className="h-3 w-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: selectionColor }}
                />
                <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  All Tasks
                </span>
              </div>
            )}
          </nav>

          {/* View Tabs and Actions on Right - Hidden on mobile */}
          <div className="hidden sm:flex items-center gap-2">
            {/* View Tabs */}
            <div className="mr-3 rounded-md border border-slate-300 p-0.5 text-xs dark:border-slate-600">
              <button
                onClick={() => { setActiveView('table'); localStorage.setItem('ee_active_view','table'); }}
                className={`rounded px-2 py-1 ${activeView === 'table' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
              >
                Table
              </button>
              <button
                onClick={() => { setActiveView('list'); localStorage.setItem('ee_active_view','list'); }}
                className={`rounded px-2 py-1 ${activeView === 'list' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
              >
                List
              </button>
            </div>
            
            {/* Export/Import/Template Dropdown */}
            <div className="relative" ref={exportMenuRef}>
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Excel
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              
              {showExportMenu && (
                <div className="absolute right-0 top-full z-50 mt-1 w-48 rounded-md border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800">
                  <button
                    onClick={handleExport}
                    disabled={isExporting}
                    className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 disabled:opacity-50"
                  >
                    {isExporting ? (
                      <>
                        <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        Exporting...
                      </>
                    ) : (
                      <>
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        Export Tasks
                      </>
                    )}
                  </button>
                  
                  <button
                    onClick={handleDownloadTemplate}
                    disabled={isDownloadingTemplate}
                    className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 disabled:opacity-50"
                  >
                    {isDownloadingTemplate ? (
                      <>
                        <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        Downloading...
                      </>
                    ) : (
                      <>
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        Download Template
                      </>
                    )}
                  </button>
                  
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isImporting}
                    className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 disabled:opacity-50"
                  >
                    {isImporting ? (
                      <>
                        <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        Importing...
                      </>
                    ) : (
                      <>
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                        </svg>
                        Import Tasks
                      </>
                    )}
                  </button>
                  
                  {/* Hidden file input */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                    onChange={handleImport}
                    className="hidden"
                  />
                </div>
              )}
            </div>
            
            <button
              onClick={() => setShowColumnsMenu(true)}
              className="flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
              Columns
            </button>
            <button
              onClick={handleOpenERNE}
              className="flex items-center gap-2 rounded-md border border-indigo-300 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100 transition-colors dark:border-indigo-600 dark:bg-indigo-900/20 dark:text-indigo-300 dark:hover:bg-indigo-900/30"
              title="Open ERNE (Cmd/Ctrl+K)"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
              ERNE
            </button>
            <button
              onClick={handleCreateTask}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
            >
              + New Task
            </button>
          </div>
        </div>
      </div>

      {/* Mobile: Search Bar and Create Button in One Line */}
      <div className="fixed top-[116px] sm:hidden left-0 right-0 z-30 px-4 py-2 bg-white/95 backdrop-blur-sm dark:bg-slate-900/95">
        <div className="flex items-center gap-2">
          {/* Search Bar */}
          <div className="relative flex-1 overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/70">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search task, assignee..."
              className="w-full bg-transparent px-10 pr-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none"
            />
            <svg
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="7" />
              <line x1="20" y1="20" x2="16.65" y2="16.65" />
            </svg>
          </div>
          
          {/* ERNE Button */}
          <button
            onClick={handleOpenERNE}
            className="flex-shrink-0 flex items-center gap-1.5 rounded-md border border-indigo-300 bg-indigo-50 px-3 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors dark:border-indigo-600 dark:bg-indigo-900/20 dark:text-indigo-300 dark:hover:bg-indigo-900/30"
            title="Open ERNE"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            ERNE
          </button>
          {/* Create Task Button */}
          <button
            onClick={handleCreateTask}
            className="flex-shrink-0 rounded-md bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors shadow-lg"
          >
            + Create
          </button>
        </div>
      </div>

      {/* Columns Menu */}
      <ColumnsMenu
        isOpen={showColumnsMenu}
        onClose={() => setShowColumnsMenu(false)}
      />

      {/* Task List */}
      <div className="flex-1 overflow-hidden sm:pt-[60px]">
        {activeView === 'table' ? (
          <TasksTableView />
        ) : (
          <TasksListView showColumnsButton={false} />
        )}
      </div>

      {/* ERNE (TaskFlow-style UI) */}
      <ERNEChatCreator
        isOpen={isERNEOpen}
        onClose={() => setIsERNEOpen(false)}
        onTaskCreated={(taskId) => navigate(`/tasks/${taskId}`)}
      />
    </div>
  );
};

export default EagleEyeHome;


