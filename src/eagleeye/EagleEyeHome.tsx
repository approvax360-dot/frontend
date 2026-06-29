import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQueryClient } from 'react-query';
import TasksListView from '../components/tasks/TasksListView';
import TasksTableView from '../components/tasks/TasksTableView';
import TasksToolbar from '../components/tasks/TasksToolbar';
import ColumnsMenu from '../components/tasks/ColumnsMenu';
import { useProjectStore } from '../stores/projectStore';
import { useFilterStore, type FocusPreset } from '../stores/filterStore';
import WorkspaceFocusCards from '../components/workspace/WorkspaceFocusCards';
import { useWorkspaceFocusQuery } from '../hooks/useWorkspaceFocusQuery';
import { useWorkspaceListParams } from '../hooks/useWorkspaceFilterParams';
import { useWorkspaceTasksQuery, useUsersQuery } from '../hooks/useWorkspaceTasksQuery';
import api from '../services/api';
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
  const queryClient = useQueryClient();
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<TaskFolder | null>(null);
  const [activeView, setActiveView] = useState<'table' | 'list'>(() => {
    const saved = localStorage.getItem('ee_active_view');
    return saved === 'list' || saved === 'table' ? (saved as 'table' | 'list') : 'table';
  });
  const [isERNEOpen, setIsERNEOpen] = useState(false);
  const { selectedProjectId, selectedFolderId, getProjectById, selectProject } = useProjectStore();
  const { focusPreset, applyFocusPreset, clearFocusPreset, meMode, forceMeMode, toggleMeMode } =
    useFilterStore();
  const { data: focusData, isLoading: focusLoading } = useWorkspaceFocusQuery();
  const listParams = useWorkspaceListParams(1, 1);
  const {
    data: listMeta,
    dataUpdatedAt,
    isFetching: listFetching,
  } = useWorkspaceTasksQuery(listParams, { staleTime: 30_000 });

  const { data: usersData = [] } = useUsersQuery({
    staleTime: 5 * 60 * 1000,
    cacheTime: 10 * 60 * 1000,
  });
  const users = useMemo(
    () =>
      usersData.map((u: { id: string; name?: string; email?: string }) => ({
        id: u.id,
        name: u.name || u.email || 'Unknown',
        email: u.email || '',
      })),
    [usersData],
  );

  const refreshTasks = useCallback(() => {
    queryClient.invalidateQueries(['tasks']);
    queryClient.invalidateQueries(['task-summary']);
    queryClient.invalidateQueries(['workspace-focus']);
  }, [queryClient]);

  const listTotal = listMeta?.pagination?.total ?? 0;
  const syncLabel = useMemo(() => {
    if (listFetching) return 'Updating…';
    if (!dataUpdatedAt) return '';
    const secs = Math.max(0, Math.floor((Date.now() - dataUpdatedAt) / 1000));
    if (secs < 5) return 'Updated just now';
    if (secs < 60) return `Updated ${secs}s ago`;
    return `Updated ${Math.floor(secs / 60)}m ago`;
  }, [dataUpdatedAt, listFetching]);

  const handleFocusSelect = (preset: FocusPreset) => {
    if (preset === 'none') {
      clearFocusPreset();
    } else {
      applyFocusPreset(preset);
    }
  };
  const selectedProject =
    selectedProjectId && selectedProjectId !== 'all' ? getProjectById(selectedProjectId) : null;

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

  useEffect(() => {
    if (location.pathname === '/workspace' && (!selectedProjectId || selectedProjectId === null)) {
      selectProject('all');
    }
  }, []);

  const handleCreateTask = () => navigate('/tasks/create');
  const handleOpenERNE = () => setIsERNEOpen(true);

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

  const selectionColor =
    selectedProjectId === 'all' ? '#6366f1' : selectedProject?.color || '#6366f1';

  const title =
    selectedFolderId && selectedFolder
      ? selectedFolder.name
      : selectedProject
        ? selectedProject.name
        : 'All Tasks';

  const scopeHint =
    selectedProjectId === 'all'
      ? 'Across all projects'
      : selectedFolderId
        ? selectedProject?.name
        : null;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Workspace menubar — title, actions, filters */}
      <div className="sticky top-0 z-30 shrink-0 border-b border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 px-3 py-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: selectionColor }}
            />
            <h1 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {title}
            </h1>
            <span className="hidden truncate text-xs text-slate-500 dark:text-slate-400 sm:inline">
              {listTotal.toLocaleString()} tasks
              {syncLabel ? ` · ${syncLabel}` : ''}
              {scopeHint ? ` · ${scopeHint}` : ''}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <div className="hidden rounded border border-slate-300 p-0.5 text-xs dark:border-slate-600 sm:flex">
              <button
                onClick={() => {
                  setActiveView('table');
                  localStorage.setItem('ee_active_view', 'table');
                }}
                className={`rounded px-2 py-0.5 ${activeView === 'table' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
              >
                Table
              </button>
              <button
                onClick={() => {
                  setActiveView('list');
                  localStorage.setItem('ee_active_view', 'list');
                }}
                className={`rounded px-2 py-0.5 ${activeView === 'list' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
              >
                List
              </button>
            </div>
            <button
              onClick={() => setShowColumnsMenu(true)}
              className="hidden rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 sm:block"
            >
              Columns
            </button>
            <button
              onClick={handleOpenERNE}
              className="rounded border border-indigo-300 bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-600 dark:bg-indigo-900/20 dark:text-indigo-300"
              title="Open ERNE (Cmd/Ctrl+K)"
            >
              ERNE
            </button>
            <button
              onClick={handleCreateTask}
              className="rounded bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700"
            >
              + Task
            </button>
          </div>
        </div>

        <TasksToolbar
          users={users}
          filtersOnly
          hideSearch
          compact
          meMode={meMode || forceMeMode}
          onToggleMeMode={toggleMeMode}
          onRefresh={refreshTasks}
          isLoading={listFetching}
        />
      </div>

      <ColumnsMenu isOpen={showColumnsMenu} onClose={() => setShowColumnsMenu(false)} />

      <WorkspaceFocusCards
        data={focusData}
        loading={focusLoading}
        activePreset={focusPreset}
        activeListTotal={focusPreset !== 'none' ? listTotal : undefined}
        onSelect={handleFocusSelect}
      />

      <div className="flex-1 overflow-hidden">
        {activeView === 'table' ? <TasksTableView /> : <TasksListView showColumnsButton={false} />}
      </div>

      <ERNEChatCreator
        isOpen={isERNEOpen}
        onClose={() => setIsERNEOpen(false)}
        onTaskCreated={(taskId) => navigate(`/tasks/${taskId}`)}
      />
    </div>
  );
};

export default EagleEyeHome;
