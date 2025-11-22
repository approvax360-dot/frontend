import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import TasksListView from '../components/tasks/TasksListView';
import TasksTableView from '../components/tasks/TasksTableView';
import ColumnsMenu from '../components/tasks/ColumnsMenu';
import { useProjectStore } from '../stores/projectStore';
import api from '../services/api';

interface TaskFolder {
  id: string;
  name: string;
  projectId: string;
  color?: string;
}

const EagleEyeHome = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<TaskFolder | null>(null);
  const [activeView, setActiveView] = useState<'table' | 'list'>(() => {
    const saved = localStorage.getItem('ee_active_view');
    return (saved === 'list' || saved === 'table') ? (saved as any) : 'table';
  });
  const { selectedProjectId, selectedFolderId, getProjectById, selectProject } = useProjectStore();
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

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header with Breadcrumb, View Tabs and Actions */}
      <div className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/95">
        <div className="flex items-center justify-between px-4 py-3">
          {/* Breadcrumb on Left */}
          <nav className="flex items-center gap-2 flex-shrink-0" aria-label="Breadcrumb">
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

          {/* View Tabs and Actions on Right */}
          <div className="flex items-center gap-2">
            {/* View Tabs */}
            <div className="mr-3 hidden rounded-md border border-slate-300 p-0.5 text-xs dark:border-slate-600 sm:flex">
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
              onClick={handleCreateTask}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
            >
              + New Task
            </button>
          </div>
        </div>
      </div>

      {/* Columns Menu */}
      <ColumnsMenu
        isOpen={showColumnsMenu}
        onClose={() => setShowColumnsMenu(false)}
      />

      {/* Task List */}
      <div className="flex-1 overflow-hidden">
        {activeView === 'table' ? (
          <TasksTableView />
        ) : (
          <TasksListView showColumnsButton={false} />
        )}
      </div>
    </div>
  );
};

export default EagleEyeHome;


