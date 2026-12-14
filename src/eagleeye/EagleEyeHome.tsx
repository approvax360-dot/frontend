import { useState, useEffect, useMemo, useCallback, lazy, Suspense } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQueryClient } from 'react-query';
import TasksListView from '../components/tasks/TasksListView';
import TasksTableView from '../components/tasks/TasksTableView';
import TasksToolbar from '../components/tasks/TasksToolbar';
import ColumnsMenu from '../components/tasks/ColumnsMenu';
import SegmentedControl from '../components/ui/SegmentedControl';
import FlowLight from '../components/workspace/FlowLight';
import { useProjectStore } from '../stores/projectStore';
import { useFilterStore, type FocusPreset } from '../stores/filterStore';
import WorkspaceFocusCards from '../components/workspace/WorkspaceFocusCards';
import { useWorkspaceFocusQuery } from '../hooks/useWorkspaceFocusQuery';
import { useWorkspaceListParams } from '../hooks/useWorkspaceFilterParams';
import { useWorkspaceTasksQuery, useUsersQuery } from '../hooks/useWorkspaceTasksQuery';
import api from '../services/api';

const ERNEChatCreator = lazy(() => import('../components/erne/ERNEChatCreator'));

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
  const { focusPreset, applyFocusPreset, clearFocusPreset, meMode, toggleMeMode } =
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
    selectedProjectId === 'all' ? '#2563eb' : selectedProject?.color || '#2563eb';

  const scopeTitle =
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

  const needsAttention = focusData?.needsAttention ?? 0;
  const dueToday = focusData?.dueToday ?? 0;

  const attentionSummary = focusLoading
    ? 'Loading priorities…'
    : `${needsAttention} ${needsAttention === 1 ? 'item needs' : 'items need'} attention · ${dueToday} due today`;

  const workspaceBarLine = [attentionSummary, syncLabel].filter(Boolean).join(' · ');

  const workspaceBarTooltip = [
    scopeTitle,
    `${listTotal.toLocaleString()} tasks`,
    scopeHint,
    attentionSummary,
    syncLabel,
  ]
    .filter(Boolean)
    .join(' · ');

  const handleViewChange = (view: 'table' | 'list') => {
    setActiveView(view);
    localStorage.setItem('ee_active_view', view);
  };

  // On phones the table/list toggle is hidden — always use list cards so reload isn't blank.
  const [isNarrow, setIsNarrow] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  useEffect(() => {
    const onResize = () => setIsNarrow(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const viewForViewport = isNarrow ? 'list' : activeView;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-surface">
      {/* Workspace bar — scope + attention summary + sync label + actions, one line */}
      <div className="sticky top-0 z-30 shrink-0 border-b border-border-subtle bg-surface-raised">
        <div className="relative overflow-hidden">
        <FlowLight />
        <div className="relative z-10 flex items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-4 sm:py-2.5">
          <div
            className="flex min-w-0 flex-1 items-center gap-2"
            title={workspaceBarTooltip}
          >
            <div
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: selectionColor }}
              aria-hidden
            />
            <div className="min-w-0">
              <p className="truncate text-workspace-title text-ink-primary">{scopeTitle}</p>
              <p className="hidden truncate text-secondary text-ink-secondary sm:block">
                {workspaceBarLine}
              </p>
              <p className="truncate text-[11px] text-ink-caption sm:hidden">
                {focusLoading
                  ? 'Loading…'
                  : `${needsAttention} attention · ${dueToday} due today`}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="hidden sm:block">
              <SegmentedControl
                options={[
                  { value: 'table', label: 'Table' },
                  { value: 'list', label: 'List' },
                ]}
                value={activeView}
                onChange={handleViewChange}
              />
            </div>
            <button
              onClick={() => setShowColumnsMenu(true)}
              className="hidden rounded-md border border-border-subtle bg-surface-raised px-3 py-2 text-caption font-medium text-ink-secondary transition-colors duration-fast hover:bg-surface dark:bg-slate-800 sm:block"
            >
              Columns
            </button>
            <button
              onClick={handleOpenERNE}
              className="rounded-md border border-border-subtle bg-surface-raised px-2.5 py-1.5 text-caption font-medium text-ink-secondary transition-colors duration-fast hover:bg-surface dark:bg-slate-800 sm:px-3 sm:py-2"
              title="Open ERNE (Cmd/Ctrl+K)"
            >
              ERNE
            </button>
            <button
              onClick={handleCreateTask}
              className="rounded-md bg-primary px-2.5 py-1.5 text-caption font-medium text-white transition-colors duration-fast hover:bg-primary-hover active:scale-[0.98] sm:px-3 sm:py-2"
            >
              + Task
            </button>
          </div>
        </div>
        </div>
      </div>

      <ColumnsMenu isOpen={showColumnsMenu} onClose={() => setShowColumnsMenu(false)} />

      <WorkspaceFocusCards
        data={focusData}
        loading={focusLoading}
        activePreset={focusPreset}
        onSelect={handleFocusSelect}
      />

      <TasksToolbar
        users={users}
        filtersOnly
        hideSearch
        compact
        meMode={meMode}
        onToggleMeMode={toggleMeMode}
        onRefresh={refreshTasks}
        isLoading={listFetching}
      />

      <div className="min-h-0 flex-1 overflow-hidden">
        {viewForViewport === 'table' ? (
          <TasksTableView />
        ) : (
          <TasksListView showColumnsButton={false} />
        )}
      </div>

      {isERNEOpen && (
        <Suspense fallback={null}>
          <ERNEChatCreator
            isOpen={isERNEOpen}
            onClose={() => setIsERNEOpen(false)}
            onTaskCreated={(taskId) => navigate(`/tasks/${taskId}`)}
          />
        </Suspense>
      )}
    </div>
  );
};

export default EagleEyeHome;
