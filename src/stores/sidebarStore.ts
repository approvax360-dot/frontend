import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { sidebarConfig } from '../components/sidebar/config/sidebarConfig';

interface SidebarStore {
  isCollapsed: boolean;
  expandedSections: Set<string>;
  toggleCollapse: () => void;
  toggleSection: (sectionId: string) => void;
  expandSection: (sectionId: string) => void;
  collapseSection: (sectionId: string) => void;
  setExpandedSections: (sections: Set<string>) => void;
}

// Get default expanded sections from config
const getDefaultExpandedSections = (): Set<string> => {
  const defaultExpanded = new Set<string>(['workspaces']); // Always expand workspaces by default
  sidebarConfig.modules.forEach((module) => {
    if (module.defaultExpanded) {
      defaultExpanded.add(module.id);
    }
  });
  return defaultExpanded;
};

export const useSidebarStore = create<SidebarStore>()(
  persist(
    (set) => ({
      isCollapsed: false,
      expandedSections: getDefaultExpandedSections(),

      toggleCollapse: () => {
        set((state) => ({ isCollapsed: !state.isCollapsed }));
      },

      toggleSection: (sectionId: string) => {
        set((state) => {
          const newSet = new Set(state.expandedSections);
          if (newSet.has(sectionId)) {
            newSet.delete(sectionId);
          } else {
            newSet.add(sectionId);
          }
          return { expandedSections: newSet };
        });
      },

      expandSection: (sectionId: string) => {
        set((state) => {
          const newSet = new Set(state.expandedSections);
          newSet.add(sectionId);
          return { expandedSections: newSet };
        });
      },

      collapseSection: (sectionId: string) => {
        set((state) => {
          const newSet = new Set(state.expandedSections);
          newSet.delete(sectionId);
          return { expandedSections: newSet };
        });
      },

      setExpandedSections: (sections: Set<string>) => {
        set({ expandedSections: sections });
      },
    }),
    {
      name: 'nagrik-sidebar-store',
      partialize: (state) => ({
        isCollapsed: state.isCollapsed,
        expandedSections: Array.from(state.expandedSections),
      }),
      // Custom merge function to convert array back to Set
      merge: (persistedState: any, currentState: SidebarStore) => {
        if (!persistedState) return currentState;
        return {
          ...currentState,
          isCollapsed: persistedState.isCollapsed ?? currentState.isCollapsed,
          expandedSections: persistedState.expandedSections
            ? new Set(persistedState.expandedSections)
            : currentState.expandedSections,
        };
      },
    }
  )
);

