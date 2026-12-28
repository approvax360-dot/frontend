import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useProjectStore } from '../../stores/projectStore';
import { useAuth } from '../../contexts/AuthContext';
import NewProjectModal from './NewProjectModal';
import NewFolderModal from './NewFolderModal';
import api from '../../services/api';

interface TaskFolder {
  id: string;
  name: string;
  projectId: string;
  color?: string | null;
  description?: string | null;
  isArchived?: boolean;
}

const ProjectsSidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { 
    projects, 
    selectedProjectId, 
    selectedFolderId,
    selectProject, 
    selectFolder,
    fetchProjects, 
    loading, 
    error 
  } = useProjectStore();
  const { user } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [folderModalProjectId, setFolderModalProjectId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [projectFolders, setProjectFolders] = useState<Record<string, TaskFolder[]>>({});
  const [openMenuProjectId, setOpenMenuProjectId] = useState<string | null>(null);

  // Fetch projects on mount
  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  // Fetch folders for all projects when projects are loaded
  useEffect(() => {
    if (projects.length > 0) {
      const fetchAllFolders = async () => {
        for (const project of projects) {
          if (project.id !== 'all' && !projectFolders[project.id]) {
            await fetchProjectFolders(project.id);
          }
        }
      };
      fetchAllFolders();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects.length]);

  // Fetch folders for a project
  const fetchProjectFolders = async (projectId: string) => {
    try {
      const response = await api.get(`/task-folders?projectId=${projectId}`);
      setProjectFolders(prev => ({
        ...prev,
        [projectId]: response.data || []
      }));
    } catch (error) {
      console.error('Failed to fetch folders:', error);
    }
  };

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = () => {
      if (openMenuProjectId) {
        setOpenMenuProjectId(null);
      }
    };
    
    if (openMenuProjectId) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [openMenuProjectId]);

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

  const isAdmin = user?.role === 'admin';
  const baseNavigationLinks = [
    { path: '/workspace', label: 'All Tasks', icon: '📋' },
    { path: '/my-tasks', label: 'Personal Planner', icon: '📌' },
    { path: '/my-performance', label: 'My Rhythm', icon: '📈' },
    { path: '/attendance', label: 'Attendance', icon: '📍' },
    { path: '/approval-bucket', label: 'Approval Bucket', icon: '✓' },
    { path: '/reminders', label: 'Reminders', icon: '🔔' },
    { path: '/resubmission', label: 'Resubmission', icon: '🔄' },
    { path: '/waiting-on', label: 'Waiting On', icon: '⏳' },
    { path: '/documents', label: 'Documents', icon: '📄' },
    { path: '/infodesk', label: 'InfoDesk', icon: '📢' },
  ];
  const roleLinks: { path: string; label: string; icon: string }[] = [];

  if (user?.role === 'reception' || isAdmin) {
    roleLinks.push({
      path: '/reception/cheques',
      label: 'Reception Cheques',
      icon: '💳',
    });
  }

  if (
    user?.role === 'accounts' ||
    user?.role === 'director' ||
    isAdmin
  ) {
    roleLinks.push({
      path: '/cheques/new',
      label: 'Create Cheque',
      icon: '📝',
    });
  }

  if (isAdmin) {
    roleLinks.push({
      path: '/admin',
      label: 'Admin Panel',
      icon: '⚙️',
    });
  }

  const navigationLinks = [...baseNavigationLinks, ...roleLinks];

  // Filter out 'all' from display (keep it for filtering)
  const displayProjects = projects.filter(p => p.id !== 'all');
  const filteredProjects = displayProjects.filter((project) =>
    project.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      <div
        className={`flex h-full flex-col border-r border-slate-200 bg-white transition-all duration-300 dark:border-slate-700 dark:bg-slate-900 ${
          isCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 p-4 dark:border-slate-700">
          {!isCollapsed && (
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Projects
            </h2>
          )}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <svg
              className="h-4 w-4 text-slate-600 dark:text-slate-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              {isCollapsed ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              )}
            </svg>
          </button>
        </div>

        {!isCollapsed && (
          <>
            {/* Search */}
            <div className="p-3">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search projects..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 pl-9 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                />
                <svg
                  className="absolute left-3 top-2.5 h-4 w-4 text-slate-400"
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
            </div>

            {/* Navigation Links */}
            <div className="border-b border-slate-200 px-2 pb-3 dark:border-slate-700">
              {navigationLinks.map((link) => (
                <button
                  key={link.path}
                  onClick={() => {
                    navigate(link.path);
                    if (link.path === '/workspace') {
                      selectProject(null);
                    }
                  }}
                  className={`mb-1 flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors ${
                    location.pathname === link.path || 
                    (link.path === '/infodesk' && location.pathname.startsWith('/infodesk'))
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="text-base">{link.icon}</span>
                  <span className="flex-1">{link.label}</span>
                </button>
              ))}
            </div>

            {/* Projects Section Header */}
            <div className="px-3 pt-4 pb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Projects
              </h3>
            </div>

            {/* Projects List */}
            <div className="flex-1 overflow-y-auto px-2">
              {loading && (
                <div className="px-3 py-4 text-center text-sm text-slate-500 dark:text-slate-400">
                  Loading projects...
                </div>
              )}
              
              {error && (
                <div className="px-3 py-4 text-center text-sm text-rose-600 dark:text-rose-400">
                  <p>{error}</p>
                  <button
                    onClick={() => fetchProjects()}
                    className="mt-2 text-xs underline hover:text-rose-700 dark:hover:text-rose-300"
                  >
                    Retry
                  </button>
                </div>
              )}
              
              {!loading && !error && filteredProjects.map((project) => {
                const folders = projectFolders[project.id] || [];
                const isProjectSelected = selectedProjectId === project.id;

                return (
                  <div key={project.id} className="mb-1">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          selectProject(project.id);
                          setOpenMenuProjectId(null);
                        }}
                        className={`flex-1 flex items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                          isProjectSelected && !selectedFolderId
                            ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div
                          className="h-3 w-3 flex-shrink-0 rounded-full"
                          style={{ backgroundColor: project.color || '#6366f1' }}
                        />
                        <span className="flex-1 truncate font-medium">
                          {project.name}
                        </span>
                      </button>
                      {isAdmin && (
                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuProjectId(openMenuProjectId === project.id ? null : project.id);
                            }}
                            className="flex-shrink-0 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded transition-colors"
                            title="Project options"
                          >
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                            </svg>
                          </button>
                          
                          {/* Dropdown Menu */}
                          {openMenuProjectId === project.id && (
                            <div className="absolute right-0 top-8 z-50 w-48 rounded-md border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCreateFolder(project.id, e);
                                  setOpenMenuProjectId(null);
                                }}
                                className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                              >
                                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                <span>Add Folder</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    
                    {/* Folders dropdown - always visible when folders exist */}
                    {folders.length > 0 ? (
                      <div className="ml-6 mt-1 border-l-2 border-slate-200 pl-3 dark:border-slate-700">
                        <select
                          value={selectedFolderId || ''}
                          onChange={(e) => {
                            if (e.target.value) {
                              selectFolder(e.target.value, project.id);
                            } else {
                              selectProject(project.id);
                            }
                          }}
                          className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <option value="">Select a folder...</option>
                          {folders.map((folder) => (
                            <option key={folder.id} value={folder.id}>
                              {folder.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      // Show dropdown even when no folders to indicate it's available
                      isAdmin && (
                        <div className="ml-6 mt-1 border-l-2 border-slate-200 pl-3 dark:border-slate-700">
                          <select
                            value=""
                            disabled
                            className="w-full rounded-md border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs text-slate-400 dark:border-slate-600 dark:bg-slate-800/50 dark:text-slate-500"
                          >
                            <option value="">No folders yet</option>
                          </select>
                        </div>
                      )
                    )}
                  </div>
                );
              })}

              {!loading && !error && filteredProjects.length === 0 && (
                <div className="px-3 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  {searchQuery ? 'No projects found' : 'No projects yet. Create one to get started!'}
                </div>
              )}
            </div>

            {/* Add Project Button - Admin Only */}
            {isAdmin && (
              <div className="border-t border-slate-200 p-3 dark:border-slate-700">
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="flex w-full items-center gap-2 rounded-md border border-dashed border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-600 dark:text-slate-400 dark:hover:border-indigo-500 dark:hover:bg-indigo-900/20 dark:hover:text-indigo-400"
                >
                  <svg
                    className="h-4 w-4"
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
          </>
        )}

        {isCollapsed && (
          <div className="flex flex-1 flex-col items-center gap-2 py-4">
            {displayProjects.slice(0, 5).map((project) => (
              <button
                key={project.id}
                onClick={() => selectProject(project.id)}
                className={`h-10 w-10 rounded-md transition-all ${
                  selectedProjectId === project.id
                    ? 'bg-indigo-100 ring-2 ring-indigo-500 dark:bg-indigo-900/50'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title={project.name}
              >
                <div
                  className="mx-auto h-4 w-4 rounded-full"
                  style={{ backgroundColor: project.color || '#6366f1' }}
                />
              </button>
            ))}
          </div>
        )}
      </div>

      <NewProjectModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          fetchProjects(); // Refresh projects after modal closes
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
    </>
  );
};

export default ProjectsSidebar;

