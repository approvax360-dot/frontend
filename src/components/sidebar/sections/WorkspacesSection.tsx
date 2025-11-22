import { useState, useEffect } from 'react';
import { useProjectStore } from '../../../stores/projectStore';
import { useSidebarStore } from '../../../stores/sidebarStore';
import { useAuth } from '../../../contexts/AuthContext';
import NewProjectModal from '../NewProjectModal';
import NewFolderModal from '../NewFolderModal';
import EditProjectModal from '../modals/EditProjectModal';
import EditFolderModal from '../modals/EditFolderModal';
import DeleteConfirmationModal from '../modals/DeleteConfirmationModal';
import GrantAccessModal from '../modals/GrantAccessModal';
import ViewPermissionsModal from '../modals/ViewPermissionsModal';
import ContextMenu, { ContextMenuOption } from '../components/ContextMenu';
import api from '../../../services/api';
import CollapsibleSection from '../components/CollapsibleSection';

interface TaskFolder {
  id: string;
  name: string;
  projectId: string;
  color?: string | null;
  description?: string | null;
  isArchived?: boolean;
  createdById?: string;
}

const WorkspacesSection = () => {
  const {
    projects,
    selectedProjectId,
    selectedFolderId,
    selectProject,
    selectFolder,
    fetchProjects,
    deleteProject,
    loading,
    error,
  } = useProjectStore();
  const { expandedSections, toggleSection } = useSidebarStore();
  const { user } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [folderModalProjectId, setFolderModalProjectId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());
  const [projectFolders, setProjectFolders] = useState<Record<string, TaskFolder[]>>({});
  const [showArchived, setShowArchived] = useState(false);
  
  // Context menu state
  const [contextMenu, setContextMenu] = useState<{
    isOpen: boolean;
    position: { x: number; y: number };
    type: 'project' | 'folder' | null;
    itemId: string;
    projectId?: string;
  }>({
    isOpen: false,
    position: { x: 0, y: 0 },
    type: null,
    itemId: '',
  });

  // Modal states
  const [editProjectModal, setEditProjectModal] = useState<{ isOpen: boolean; projectId: string }>({
    isOpen: false,
    projectId: '',
  });
  const [editFolderModal, setEditFolderModal] = useState<{ isOpen: boolean; folderId: string; projectId: string }>({
    isOpen: false,
    folderId: '',
    projectId: '',
  });
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    type: 'project' | 'folder';
    itemId: string;
    itemName: string;
    impactInfo?: { tasksCount?: number; foldersCount?: number };
  }>({
    isOpen: false,
    type: 'project',
    itemId: '',
    itemName: '',
  });
  const [isDeleting, setIsDeleting] = useState(false);
  
  // Permission modals state
  const [grantAccessModal, setGrantAccessModal] = useState<{
    isOpen: boolean;
    type: 'project' | 'folder' | null;
    itemId: string;
    itemName: string;
  }>({
    isOpen: false,
    type: null,
    itemId: '',
    itemName: '',
  });
  const [viewPermissionsModal, setViewPermissionsModal] = useState<{
    isOpen: boolean;
    type: 'project' | 'folder' | null;
    itemId: string;
    itemName?: string;
    creatorId?: string;
  }>({
    isOpen: false,
    type: null,
    itemId: '',
  });

  const isAdmin = user?.role === 'admin';
  const isExpanded = expandedSections.has('workspaces');

  // Fetch projects on mount and when showArchived changes
  useEffect(() => {
    if (isExpanded) {
      fetchProjects(showArchived);
    }
  }, [fetchProjects, isExpanded, showArchived]);

  // Refresh folders when showArchived changes
  useEffect(() => {
    if (isExpanded && expandedProjects.size > 0) {
      expandedProjects.forEach((projectId) => {
        fetchProjectFolders(projectId);
      });
    }
  }, [showArchived]);

  // Fetch folders for a project
  const fetchProjectFolders = async (projectId: string) => {
    try {
      const url = showArchived 
        ? `/task-folders?projectId=${projectId}&includeArchived=true`
        : `/task-folders?projectId=${projectId}`;
      const response = await api.get(url);
      setProjectFolders((prev) => ({
        ...prev,
        [projectId]: response.data || [],
      }));
    } catch (error) {
      console.error('Failed to fetch folders:', error);
    }
  };

  // Toggle project expansion
  const toggleProjectExpansion = (projectId: string) => {
    setExpandedProjects((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(projectId)) {
        newSet.delete(projectId);
      } else {
        newSet.add(projectId);
        // Fetch folders when expanding
        if (!projectFolders[projectId]) {
          fetchProjectFolders(projectId);
        }
      }
      return newSet;
    });
  };

  // Handle folder creation
  const handleCreateFolder = (projectId: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    setFolderModalProjectId(projectId);
    setFolderModalOpen(true);
  };

  // Handle folder created callback
  const handleFolderCreated = () => {
    if (folderModalProjectId) {
      fetchProjectFolders(folderModalProjectId);
    }
  };

  // Context menu handlers
  const openContextMenu = (
    e: React.MouseEvent,
    type: 'project' | 'folder',
    itemId: string,
    projectId?: string
  ) => {
    e.stopPropagation();
    setContextMenu({
      isOpen: true,
      position: { x: e.clientX, y: e.clientY },
      type,
      itemId,
      projectId,
    });
  };

  const closeContextMenu = () => {
    setContextMenu({
      isOpen: false,
      position: { x: 0, y: 0 },
      type: null,
      itemId: '',
    });
  };

  // Project actions
  const handleEditProject = (projectId: string) => {
    closeContextMenu();
    setEditProjectModal({ isOpen: true, projectId });
  };

  const handleDeleteProject = async (projectId: string) => {
    closeContextMenu();
    try {
      // Fetch project details for impact info
      const project = projects.find((p) => p.id === projectId);
      const folders = projectFolders[projectId] || [];
      
      setDeleteModal({
        isOpen: true,
        type: 'project',
        itemId: projectId,
        itemName: project?.name || 'this project',
        impactInfo: {
          foldersCount: folders.length,
        },
      });
    } catch (error) {
      console.error('Failed to fetch project details:', error);
    }
  };

  const handleArchiveProject = async (projectId: string, archive: boolean) => {
    closeContextMenu();
    try {
      await api.post(`/projects/${projectId}/archive`, { archive });
      await fetchProjects(showArchived);
      // Refresh folders if project was expanded
      if (expandedProjects.has(projectId)) {
        fetchProjectFolders(projectId);
      }
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to archive project');
    }
  };

  const handleDuplicateProject = async (projectId: string) => {
    closeContextMenu();
    try {
      await api.post(`/projects/${projectId}/duplicate`);
      await fetchProjects(showArchived);
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to duplicate project');
    }
  };

  // Folder actions
  const handleEditFolder = (folderId: string, projectId: string) => {
    closeContextMenu();
    setEditFolderModal({ isOpen: true, folderId, projectId });
  };

  const handleDeleteFolder = async (folderId: string, projectId: string) => {
    closeContextMenu();
    try {
      const folders = projectFolders[projectId] || [];
      const folder = folders.find((f) => f.id === folderId);
      
      setDeleteModal({
        isOpen: true,
        type: 'folder',
        itemId: folderId,
        itemName: folder?.name || 'this folder',
        impactInfo: {},
      });
    } catch (error) {
      console.error('Failed to fetch folder details:', error);
    }
  };

  const handleArchiveFolder = async (folderId: string, projectId: string, archive: boolean) => {
    closeContextMenu();
    try {
      await api.post(`/task-folders/${folderId}/archive`, { archive });
      fetchProjectFolders(projectId);
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to archive folder');
    }
  };

  const handleDuplicateFolder = async (folderId: string, projectId: string) => {
    closeContextMenu();
    try {
      await api.post(`/task-folders/${folderId}/duplicate`);
      fetchProjectFolders(projectId);
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to duplicate folder');
    }
  };

      // Confirm delete
  const confirmDelete = async () => {
    setIsDeleting(true);
    try {
      if (deleteModal.type === 'project') {
        await deleteProject(deleteModal.itemId);
        await fetchProjects(showArchived);
      } else {
        await api.delete(`/task-folders/${deleteModal.itemId}`);
        if (contextMenu.projectId) {
          fetchProjectFolders(contextMenu.projectId);
        }
      }
      setDeleteModal({ isOpen: false, type: 'project', itemId: '', itemName: '' });
    } catch (error: any) {
      alert(error.response?.data?.error || `Failed to delete ${deleteModal.type}`);
    } finally {
      setIsDeleting(false);
    }
  };

  // Get context menu options
  const getContextMenuOptions = (): ContextMenuOption[] => {
    if (!contextMenu.type) return [];

    if (contextMenu.type === 'project') {
      const project = projects.find((p) => p.id === contextMenu.itemId);
      const isArchived = project?.isArchived || false;

      return [
        {
          label: 'Edit',
          icon: (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          ),
          onClick: () => handleEditProject(contextMenu.itemId),
        },
        {
          label: isArchived ? 'Unarchive' : 'Archive',
          icon: (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
            </svg>
          ),
          onClick: () => handleArchiveProject(contextMenu.itemId, !isArchived),
        },
        {
          label: 'Duplicate',
          icon: (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          ),
          onClick: () => handleDuplicateProject(contextMenu.itemId),
        },
        {
          label: 'Grant Access',
          icon: (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
            </svg>
          ),
          onClick: () => {
            const project = projects.find((p) => p.id === contextMenu.itemId);
            if (project) {
              setGrantAccessModal({
                isOpen: true,
                type: 'project',
                itemId: contextMenu.itemId,
                itemName: project.name,
              });
            }
            closeContextMenu();
          },
        },
        {
          label: 'View Permissions',
          icon: (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          ),
          onClick: () => {
            const project = projects.find((p) => p.id === contextMenu.itemId);
            if (project) {
              setViewPermissionsModal({
                isOpen: true,
                type: 'project',
                itemId: contextMenu.itemId,
                itemName: project.name,
                creatorId: project.createdById,
              });
            }
            closeContextMenu();
          },
        },
        { divider: true },
        {
          label: 'Delete',
          danger: true,
          icon: (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          ),
          onClick: () => handleDeleteProject(contextMenu.itemId),
        },
      ];
    } else {
      // Folder options
      const folders = contextMenu.projectId ? projectFolders[contextMenu.projectId] || [] : [];
      const folder = folders.find((f) => f.id === contextMenu.itemId);
      const isArchived = folder?.isArchived || false;

      return [
        {
          label: 'Edit',
          icon: (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          ),
          onClick: () => handleEditFolder(contextMenu.itemId, contextMenu.projectId || ''),
        },
        {
          label: isArchived ? 'Unarchive' : 'Archive',
          icon: (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
            </svg>
          ),
          onClick: () => handleArchiveFolder(contextMenu.itemId, contextMenu.projectId || '', !isArchived),
        },
        {
          label: 'Duplicate',
          icon: (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          ),
          onClick: () => handleDuplicateFolder(contextMenu.itemId, contextMenu.projectId || ''),
        },
        {
          label: 'Grant Access',
          icon: (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
            </svg>
          ),
          onClick: () => {
            const folders = contextMenu.projectId ? projectFolders[contextMenu.projectId] || [] : [];
            const folder = folders.find((f) => f.id === contextMenu.itemId);
            if (folder) {
              setGrantAccessModal({
                isOpen: true,
                type: 'folder',
                itemId: contextMenu.itemId,
                itemName: folder.name,
              });
            }
            closeContextMenu();
          },
        },
        {
          label: 'View Permissions',
          icon: (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          ),
          onClick: () => {
            const folders = contextMenu.projectId ? projectFolders[contextMenu.projectId] || [] : [];
            const folder = folders.find((f) => f.id === contextMenu.itemId);
            if (folder) {
              setViewPermissionsModal({
                isOpen: true,
                type: 'folder',
                itemId: contextMenu.itemId,
                itemName: folder.name,
                creatorId: folder.createdById,
              });
            }
            closeContextMenu();
          },
        },
        { divider: true },
        {
          label: 'Delete',
          danger: true,
          icon: (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          ),
          onClick: () => handleDeleteFolder(contextMenu.itemId, contextMenu.projectId || ''),
        },
      ];
    }
  };

  // Filter out 'all' from display (keep it for filtering)
  const displayProjects = projects.filter((p) => p.id !== 'all');
  const filteredProjects = displayProjects.filter((project) =>
    project.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      <div className="border-b border-slate-200 px-2 py-3 dark:border-slate-700">
        <CollapsibleSection
          id="workspaces"
          title="Workspaces"
          icon="📁"
          isExpanded={isExpanded}
          onToggle={() => toggleSection('workspaces')}
        >
          {/* Search and Archived Toggle */}
          <div className="px-2 pb-2 space-y-2">
            <div className="relative">
              <input
                type="text"
                placeholder="Search projects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 pl-8 text-xs focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              />
              <svg
                className="absolute left-2.5 top-2 h-3 w-3 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
            {isAdmin && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700"
                />
                <span className="text-xs text-slate-600 dark:text-slate-400">
                  Show archived
                </span>
              </label>
            )}
          </div>

          {/* Projects List */}
          <div className="max-h-96 overflow-y-auto px-2">
            {loading && (
              <div className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                Loading projects...
              </div>
            )}

            {error && (
              <div className="px-3 py-4 text-center text-xs text-rose-600 dark:text-rose-400">
                <p>{error}</p>
                <button
                  onClick={() => fetchProjects(showArchived)}
                  className="mt-2 text-xs underline hover:text-rose-700 dark:hover:text-rose-300"
                >
                  Retry
                </button>
              </div>
            )}

            {!loading &&
              !error &&
              filteredProjects.map((project) => {
                const isProjectExpanded = expandedProjects.has(project.id);
                const folders = projectFolders[project.id] || [];
                const hasFolders = folders.length > 0;
                const isProjectSelected = selectedProjectId === project.id;

                return (
                  <div key={project.id} className="mb-1">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => selectProject(project.id)}
                        className={`flex-1 flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                          isProjectSelected && !selectedFolderId
                            ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                        } ${project.isArchived ? 'opacity-60' : ''}`}
                      >
                        <div
                          className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                          style={{ backgroundColor: project.color || '#6366f1' }}
                        />
                        <span className="flex-1 truncate font-medium">
                          {project.name}
                          {project.isArchived && (
                            <span className="ml-1.5 text-[10px] text-slate-400 dark:text-slate-500">
                              (Archived)
                            </span>
                          )}
                        </span>
                      </button>
                      {hasFolders && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleProjectExpansion(project.id);
                          }}
                          className="flex-shrink-0 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded transition-colors"
                          title={isProjectExpanded ? 'Collapse folders' : 'Expand folders'}
                        >
                          <svg
                            className={`h-3 w-3 transition-transform ${
                              isProjectExpanded ? 'rotate-90' : ''
                            }`}
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M9 5l7 7-7 7"
                            />
                          </svg>
                        </button>
                      )}
                      {isAdmin && (
                        <>
                          <button
                            onClick={(e) => handleCreateFolder(project.id, e)}
                            className="flex-shrink-0 p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded transition-colors"
                            title="Create folder"
                          >
                            <svg
                              className="h-3 w-3"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M12 4v16m8-8H4"
                              />
                            </svg>
                          </button>
                          <button
                            onClick={(e) => openContextMenu(e, 'project', project.id)}
                            className="flex-shrink-0 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded transition-colors"
                            title="More options"
                          >
                            <svg
                              className="h-3 w-3"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z"
                              />
                            </svg>
                          </button>
                        </>
                      )}
                    </div>

                    {/* Folders list */}
                    {isProjectExpanded && folders.length > 0 && (
                      <div className="ml-4 mt-1 space-y-1 border-l-2 border-slate-200 pl-2 dark:border-slate-700">
                        {folders.map((folder) => {
                          const isFolderSelected = selectedFolderId === folder.id;
                          return (
                            <div
                              key={folder.id}
                              className="flex items-center gap-1 group"
                            >
                              <button
                                onClick={() => selectFolder(folder.id, project.id)}
                                className={`flex-1 flex items-center gap-2 rounded-md px-2 py-1 text-left text-xs transition-colors ${
                                  isFolderSelected
                                    ? 'bg-indigo-100 text-indigo-700 font-medium dark:bg-indigo-900/40 dark:text-indigo-400'
                                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800'
                                }`}
                              >
                                <div
                                  className="h-2 w-2 flex-shrink-0 rounded-full"
                                  style={{
                                    backgroundColor:
                                      folder.color || project.color || '#6366f1',
                                  }}
                                />
                                <span className={`truncate ${folder.isArchived ? 'opacity-60' : ''}`}>
                                  {folder.name}
                                  {folder.isArchived && (
                                    <span className="ml-1.5 text-[10px] text-slate-400 dark:text-slate-500">
                                      (Archived)
                                    </span>
                                  )}
                                </span>
                              </button>
                              {isAdmin && (
                                <button
                                  onClick={(e) => openContextMenu(e, 'folder', folder.id, project.id)}
                                  className="flex-shrink-0 p-1 text-slate-400 opacity-0 group-hover:opacity-100 hover:text-slate-600 dark:hover:text-slate-300 rounded transition-all"
                                  title="More options"
                                >
                                  <svg
                                    className="h-3 w-3"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z"
                                    />
                                  </svg>
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

            {!loading && !error && filteredProjects.length === 0 && (
              <div className="px-3 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                {searchQuery
                  ? 'No projects found'
                  : 'No projects yet. Create one to get started!'}
              </div>
            )}
          </div>

          {/* Add Project Button - Admin Only */}
          {isAdmin && (
            <div className="border-t border-slate-200 p-2 dark:border-slate-700 mt-2">
              <button
                onClick={() => setIsModalOpen(true)}
                className="flex w-full items-center gap-2 rounded-md border border-dashed border-slate-300 px-2 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-600 dark:text-slate-400 dark:hover:border-indigo-500 dark:hover:bg-indigo-900/20 dark:hover:text-indigo-400"
              >
                <svg
                  className="h-3 w-3"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 4v16m8-8H4"
                  />
                </svg>
                New Project
              </button>
            </div>
          )}
        </CollapsibleSection>
      </div>

      <NewProjectModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          fetchProjects(showArchived); // Refresh projects after modal closes
        }}
      />

      {folderModalOpen && folderModalProjectId && (
        <NewFolderModal
          isOpen={folderModalOpen}
          onClose={() => {
            setFolderModalOpen(false);
            setFolderModalProjectId(null);
          }}
          projectId={folderModalProjectId}
          onFolderCreated={handleFolderCreated}
        />
      )}

      {/* Context Menu */}
      <ContextMenu
        isOpen={contextMenu.isOpen}
        onClose={closeContextMenu}
        options={getContextMenuOptions()}
        position={contextMenu.position}
      />

      {/* Edit Project Modal */}
      {editProjectModal.isOpen && (() => {
        const project = projects.find((p) => p.id === editProjectModal.projectId);
        if (!project) return null;
        return (
          <EditProjectModal
            isOpen={editProjectModal.isOpen}
            onClose={() => {
              setEditProjectModal({ isOpen: false, projectId: '' });
              fetchProjects(showArchived);
            }}
            projectId={editProjectModal.projectId}
            initialData={{
              name: project.name,
              description: project.description,
              color: project.color,
            }}
          />
        );
      })()}

      {/* Edit Folder Modal */}
      {editFolderModal.isOpen && (() => {
        const folders = projectFolders[editFolderModal.projectId] || [];
        const folder = folders.find((f) => f.id === editFolderModal.folderId);
        if (!folder) return null;
        return (
          <EditFolderModal
            isOpen={editFolderModal.isOpen}
            onClose={() => setEditFolderModal({ isOpen: false, folderId: '', projectId: '' })}
            folderId={editFolderModal.folderId}
            projectId={editFolderModal.projectId}
            initialData={{
              name: folder.name,
              description: folder.description,
              color: folder.color,
            }}
            onFolderUpdated={() => {
              fetchProjectFolders(editFolderModal.projectId);
            }}
          />
        );
      })()}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        isOpen={deleteModal.isOpen}
        onClose={() => setDeleteModal({ isOpen: false, type: 'project', itemId: '', itemName: '' })}
        onConfirm={confirmDelete}
        title={`Delete ${deleteModal.type === 'project' ? 'Project' : 'Folder'}?`}
        message={`Are you sure you want to delete "${deleteModal.itemName}"?`}
        itemName={deleteModal.itemName}
        impactInfo={deleteModal.impactInfo}
        isDeleting={isDeleting}
      />

      {/* Permission Modals */}
      {grantAccessModal.type && (
        <GrantAccessModal
          isOpen={grantAccessModal.isOpen}
          onClose={() => setGrantAccessModal({ isOpen: false, type: null, itemId: '', itemName: '' })}
          type={grantAccessModal.type}
          itemId={grantAccessModal.itemId}
          itemName={grantAccessModal.itemName}
        />
      )}

      {viewPermissionsModal.type && (
        <ViewPermissionsModal
          isOpen={viewPermissionsModal.isOpen}
          onClose={() => setViewPermissionsModal({ isOpen: false, type: null, itemId: '' })}
          type={viewPermissionsModal.type}
          itemId={viewPermissionsModal.itemId}
          itemName={viewPermissionsModal.itemName}
          creatorId={viewPermissionsModal.creatorId}
        />
      )}
    </>
  );
};

export default WorkspacesSection;


