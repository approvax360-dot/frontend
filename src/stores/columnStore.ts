import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface ColumnConfig {
  key: string;
  label: string;
  visible: boolean;
  width: number;        // Default width (used by list view, fallback for table view)
  tableWidth?: number;  // Separate width for table view (optional)
  listWidth?: number;   // Separate width for list view (optional, falls back to width)
  order: number;
}

interface ColumnStore {
  columns: ColumnConfig[];
  setColumnVisibility: (key: string, visible: boolean) => void;
  setColumnWidth: (key: string, width: number) => void;
  setTableColumnWidth: (key: string, width: number) => void;
  setListColumnWidth: (key: string, width: number) => void;
  reorderColumns: (fromIndex: number, toIndex: number) => void;
  resetColumns: () => void;
}

const DEFAULT_COLUMNS: ColumnConfig[] = [
  { key: 'title', label: 'Task', visible: true, width: 300, order: 0 },
  { key: 'status', label: 'Status', visible: true, width: 140, order: 1 },
  { key: 'assignee', label: 'Assignee', visible: true, width: 150, order: 2 },
  { key: 'assigneeDepartment', label: "Assignee's Department", visible: true, width: 180, order: 2.5 },
  { key: 'flag', label: 'Flag', visible: true, width: 120, order: 3 },
  { key: 'startDate', label: 'Start Date', visible: true, width: 120, order: 4 },
  { key: 'dueDate', label: 'End Date', visible: true, width: 120, order: 5 },
  { key: 'creator', label: 'Creator', visible: true, width: 150, order: 5.5 },
  { key: 'actualStartDate', label: 'Actual Start Date', visible: true, width: 150, order: 6 },
  { key: 'actualSubmissionDate', label: 'Actual Submission Date', visible: true, width: 180, order: 7 },
  { key: 'latestComment', label: 'Latest Comment', visible: true, width: 250, order: 8 },
  { key: 'project', label: 'Project', visible: true, width: 140, order: 9 },
  { key: 'updatedAt', label: 'Updated', visible: true, width: 160, order: 10 },
  { key: 'actions', label: 'Actions', visible: true, width: 140, order: 11 },
];

export const useColumnStore = create<ColumnStore>()(
  persist(
    (set, get) => {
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
        
        setTableColumnWidth: (key, width) =>
          set((state) => ({
            columns: state.columns.map((col) =>
              col.key === key ? { ...col, tableWidth: width } : col
            ),
          })),
        
        setListColumnWidth: (key, width) =>
          set((state) => ({
            columns: state.columns.map((col) =>
              col.key === key ? { ...col, listWidth: width } : col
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
      // Custom merge to:
      // - Keep existing user preferences (visibility, widths)
      // - Automatically add any new default columns
      // - Preserve store actions from the current state
      merge: (persistedState: any, currentState: ColumnStore): ColumnStore => {
        // Zustand's persist typically stores { state: { ... }, version: number }
        // but we also support older shape where columns might be at root.
        const persisted =
          (persistedState && persistedState.state) || persistedState || {};

        const persistedColumns: ColumnConfig[] = Array.isArray(
          (persisted as any).columns
        )
          ? (persisted as any).columns
          : currentState.columns;

        const existingKeys = new Set(
          persistedColumns.map((col: ColumnConfig) => col.key)
        );

        // Add new columns from defaults that don't exist yet
        const newColumns = DEFAULT_COLUMNS.filter(
          (col) => !existingKeys.has(col.key)
        );

        // Update existing columns with any new default metadata (label, width, order)
        // while preserving user visibility/width customizations when appropriate.
        const updatedColumns = persistedColumns.map((existingCol) => {
          const defaultCol = DEFAULT_COLUMNS.find(
            (dc) => dc.key === existingCol.key
          );
          if (!defaultCol) return existingCol;

          return {
            ...existingCol,
            label: defaultCol.label,
            // Only override width/order if they are not set in user state
            width:
              typeof existingCol.width === 'number'
                ? existingCol.width
                : defaultCol.width,
            order:
              typeof existingCol.order === 'number'
                ? existingCol.order
                : defaultCol.order,
          };
        });

        // Combine and sort
        const allColumns = [...updatedColumns, ...newColumns].sort(
          (a, b) => a.order - b.order
        );

        // CRITICAL: Only merge the columns property, keep all functions from currentState
        // This ensures setColumnVisibility, setColumnWidth, reorderColumns, resetColumns
        // are always available as functions, not overwritten by persisted data
        return {
          ...currentState, // This includes all the action functions
          columns: allColumns, // Only override the columns array
        };
      },
    }
  )
);

