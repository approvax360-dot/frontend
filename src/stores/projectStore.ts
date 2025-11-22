import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Project } from '../types/task';
import api from '../services/api';

interface ProjectStore {
  projects: Project[];
  selectedProjectId: string | null;
  selectedFolderId: string | null;
  loading: boolean;
  error: string | null;
  fetchProjects: () => Promise<void>;
  addProject: (project: Omit<Project, 'id'>) => Promise<void>;
  updateProject: (id: string, updates: Partial<Project>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  selectProject: (id: string | null) => void;
  selectFolder: (folderId: string | null, projectId: string) => void;
  clearFolderSelection: () => void;
  getProjectById: (id: string) => Project | undefined;
}

export const useProjectStore = create<ProjectStore>()(
  persist(
    (set, get) => ({
      projects: [
        { id: 'all', name: 'All Tasks', color: '#6366f1' }, // Keep 'all' for filtering
      ],
      selectedProjectId: 'all',
      selectedFolderId: null,
      loading: false,
      error: null,

      fetchProjects: async (includeArchived = false) => {
        try {
          set({ loading: true, error: null });
          const url = includeArchived ? '/projects?includeArchived=true' : '/projects';
          const response = await api.get(url);
          const backendProjects = response.data || [];
          
          // Merge with 'all' option
          // If includeArchived is false, filter out archived projects
          const projectsToShow = includeArchived 
            ? backendProjects 
            : backendProjects.filter((p: Project) => !p.isArchived);
          
          set({
            projects: [
              { id: 'all', name: 'All Tasks', color: '#6366f1' },
              ...projectsToShow,
            ],
            loading: false,
          });
        } catch (error: any) {
          console.error('Failed to fetch projects:', error);
          set({
            error: error.response?.data?.error || 'Failed to load projects',
            loading: false,
          });
        }
      },

      addProject: async (projectData) => {
        try {
          const response = await api.post('/projects', projectData);
          const newProject = response.data;
          
          set((state) => ({
            projects: [
              ...state.projects.filter(p => p.id !== 'all'),
              newProject,
              { id: 'all', name: 'All Tasks', color: '#6366f1' },
            ],
          }));
        } catch (error: any) {
          console.error('Failed to create project:', error);
          throw error;
        }
      },

      updateProject: async (id, updates) => {
        try {
          const response = await api.put(`/projects/${id}`, updates);
          const updatedProject = response.data;
          
          set((state) => ({
            projects: state.projects.map((p) =>
              p.id === id ? updatedProject : p
            ),
          }));
        } catch (error: any) {
          console.error('Failed to update project:', error);
          throw error;
        }
      },

      deleteProject: async (id) => {
        try {
          await api.delete(`/projects/${id}`);
          set((state) => ({
            projects: state.projects.filter((p) => p.id !== id),
            selectedProjectId:
              state.selectedProjectId === id ? 'all' : state.selectedProjectId,
          }));
        } catch (error: any) {
          console.error('Failed to delete project:', error);
          throw error;
        }
      },

      selectProject: (id) => {
        // When selecting "all", clear folder selection too
        if (id === 'all' || id === null) {
          set({ selectedProjectId: id, selectedFolderId: null });
        } else {
          set({ selectedProjectId: id, selectedFolderId: null }); // Clear folder when project changes
        }
      },

      selectFolder: (folderId, projectId) => {
        // Selecting a folder also selects its parent project
        set({ 
          selectedProjectId: projectId,
          selectedFolderId: folderId 
        });
      },

      clearFolderSelection: () => {
        set({ selectedFolderId: null });
      },

      getProjectById: (id) => {
        return get().projects.find((p) => p.id === id);
      },
    }),
    {
      name: 'nagrik-projects-store',
      // Only persist selectedProjectId and selectedFolderId, not projects (fetch from API)
      partialize: (state) => ({ 
        selectedProjectId: state.selectedProjectId,
        selectedFolderId: state.selectedFolderId 
      }),
    }
  )
);

