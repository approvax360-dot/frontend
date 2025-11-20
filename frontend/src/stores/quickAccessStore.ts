import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface QuickAccessItem {
  id: string;
  type: 'task' | 'document' | 'project' | 'folder';
  name: string;
  path: string;
  icon?: string;
  pinnedAt: Date;
}

export interface RecentItem {
  id: string;
  type: string;
  name: string;
  path: string;
  accessedAt: Date;
}

interface QuickAccessStore {
  pinnedItems: QuickAccessItem[];
  recentItems: RecentItem[];
  maxPinnedItems: number;
  maxRecentItems: number;
  
  addPinnedItem: (item: Omit<QuickAccessItem, 'pinnedAt'>) => void;
  removePinnedItem: (id: string) => void;
  isPinned: (id: string) => boolean;
  
  addRecentItem: (item: Omit<RecentItem, 'accessedAt'>) => void;
  clearRecentItems: () => void;
}

export const useQuickAccessStore = create<QuickAccessStore>()(
  persist(
    (set, get) => ({
      pinnedItems: [],
      recentItems: [],
      maxPinnedItems: 10,
      maxRecentItems: 20,

      addPinnedItem: (item) => {
        const existing = get().pinnedItems.find((p) => p.id === item.id);
        if (existing) return; // Already pinned

        set((state) => ({
          pinnedItems: [
            ...state.pinnedItems,
            { ...item, pinnedAt: new Date() },
          ].slice(0, state.maxPinnedItems),
        }));
      },

      removePinnedItem: (id) => {
        set((state) => ({
          pinnedItems: state.pinnedItems.filter((item) => item.id !== id),
        }));
      },

      isPinned: (id) => {
        return get().pinnedItems.some((item) => item.id === id);
      },

      addRecentItem: (item) => {
        set((state) => {
          // Remove if already exists
          const filtered = state.recentItems.filter((r) => r.id !== item.id);
          // Add to beginning
          const updated = [
            { ...item, accessedAt: new Date() },
            ...filtered,
          ].slice(0, state.maxRecentItems);
          
          return { recentItems: updated };
        });
      },

      clearRecentItems: () => {
        set({ recentItems: [] });
      },
    }),
    {
      name: 'nagrik-quick-access-store',
    }
  )
);



