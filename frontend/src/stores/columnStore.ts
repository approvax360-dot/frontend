import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface ColumnConfig {
  key: string;
  label: string;
  visible: boolean;
  width: number;
  order: number;
}

interface ColumnStore {
  columns: ColumnConfig[];
  setColumnVisibility: (key: string, visible: boolean) => void;
  setColumnWidth: (key: string, width: number) => void;
  reorderColumns: (fromIndex: number, toIndex: number) => void;
  resetColumns: () => void;
}

const DEFAULT_COLUMNS: ColumnConfig[] = [
  { key: 'title', label: 'Task', visible: true, width: 300, order: 0 },
  { key: 'status', label: 'Status', visible: true, width: 140, order: 1 },
  { key: 'assignee', label: 'Assignee', visible: true, width: 150, order: 2 },
  { key: 'flag', label: 'Flag', visible: true, width: 120, order: 3 },
  { key: 'startDate', label: 'Start Date', visible: true, width: 120, order: 4 },
  { key: 'dueDate', label: 'End Date', visible: true, width: 120, order: 5 },
  { key: 'latestComment', label: 'Latest Comment', visible: true, width: 250, order: 6 },
  { key: 'project', label: 'Project', visible: false, width: 140, order: 7 },
  { key: 'updatedAt', label: 'Updated', visible: true, width: 160, order: 8 },
  { key: 'actions', label: 'Actions', visible: true, width: 140, order: 9 },
];

export const useColumnStore = create<ColumnStore>()(
  persist(
    (set, get) => {
      // Merge default columns with persisted columns to ensure new columns are added
      const initializeColumns = () => {
        const state = get();
        const existingKeys = new Set(state.columns.map(col => col.key));
        const defaultKeys = new Set(DEFAULT_COLUMNS.map(col => col.key));
        
        // Add any new default columns that don't exist in persisted state
        const newColumns = DEFAULT_COLUMNS.filter(col => !existingKeys.has(col.key));
        
        // Update existing columns with new defaults (for width, order, etc.) while preserving visibility
        const updatedColumns = state.columns.map(existingCol => {
          const defaultCol = DEFAULT_COLUMNS.find(dc => dc.key === existingCol.key);
          if (defaultCol) {
            return {
              ...existingCol,
              label: defaultCol.label, // Update label if changed
              width: defaultCol.width, // Update width if changed
              order: defaultCol.order, // Update order if changed
              // Keep existing visibility preference
            };
          }
          return existingCol;
        });
        
        // Combine updated columns with new columns
        const allColumns = [...updatedColumns, ...newColumns];
        
        // Sort by order
        allColumns.sort((a, b) => a.order - b.order);
        
        return { columns: allColumns };
      };
      
      return {
        columns: DEFAULT_COLUMNS, // Initial state

        setColumnVisibility: (key, visible) =>
          set((state) => ({
            columns: state.columns.map((col) =>
              col.key === key ? { ...col, visible } : col
            ),
          })),

        setColumnWidth: (key, width) =>
          set((state) => ({
            columns: state.columns.map((col) =>
              col.key === key ? { ...col, width } : col
            ),
          })),

        reorderColumns: (fromIndex, toIndex) =>
          set((state) => {
            const newColumns = [...state.columns];
            const [moved] = newColumns.splice(fromIndex, 1);
            newColumns.splice(toIndex, 0, moved);
            return {
              columns: newColumns.map((col, index) => ({ ...col, order: index })),
            };
          }),

        resetColumns: () => set({ columns: DEFAULT_COLUMNS }),
      };
    },
    {
      name: 'nagrik-columns-store',
      // Merge function to add new columns to existing persisted state
      merge: (persistedState: any, currentState: any) => {
        const persisted = persistedState as ColumnStore;
        const existingKeys = new Set(persisted.columns?.map((col: ColumnConfig) => col.key) || []);
        const defaultKeys = new Set(DEFAULT_COLUMNS.map(col => col.key));
        
        // Add new columns from defaults
        const newColumns = DEFAULT_COLUMNS.filter(col => !existingKeys.has(col.key));
        
        // Update existing columns with new defaults while preserving user preferences
        const updatedColumns = (persisted.columns || []).map((existingCol: ColumnConfig) => {
          const defaultCol = DEFAULT_COLUMNS.find(dc => dc.key === existingCol.key);
          if (defaultCol) {
            return {
              ...existingCol,
              label: defaultCol.label,
              width: defaultCol.width,
              order: defaultCol.order,
              // Keep existing visibility
            };
          }
          return existingCol;
        });
        
        // Combine and sort
        const allColumns = [...updatedColumns, ...newColumns].sort((a, b) => a.order - b.order);
        
        return {
          ...persisted,
          columns: allColumns,
        };
      },
    }
  )
);

