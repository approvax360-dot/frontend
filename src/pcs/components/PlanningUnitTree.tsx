import { useMemo, useState } from 'react';
import type { PlanningUnitTreeNode, PlanningUnitType } from '../types';
import { cn } from '../../lib/cn';
import PlanningUnitFormDialog from './PlanningUnitFormDialog';
import { confirmDelete } from '../../components/Common/confirmDelete';

const STATUS_STYLES: Record<string, string> = {
  planned: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  active: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  complete: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  on_hold: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
};

interface PlanningUnitTreeProps {
  tree: PlanningUnitTreeNode[];
  types: PlanningUnitType[];
  typesLoading?: boolean;
  selectedId: string | null;
  onSelect: (node: PlanningUnitTreeNode | null) => void;
  onCreate: (
    values: { code: string; name: string; planningUnitTypeId: string; status?: string },
    parentId?: string | null
  ) => Promise<void>;
  onUpdate: (
    id: string,
    values: { code: string; name: string; planningUnitTypeId: string; status?: string }
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onCreateType?: (values: { code: string; name: string }) => Promise<void>;
}

function TreeNode({
  node,
  depth,
  selectedId,
  expanded,
  onToggle,
  onSelect,
  onAddChild,
  onEdit,
  onDelete,
  typeName,
}: {
  node: PlanningUnitTreeNode;
  depth: number;
  selectedId: string | null;
  expanded: Set<string>;
  onToggle: (id: string) => void;
  onSelect: (node: PlanningUnitTreeNode) => void;
  onAddChild: (node: PlanningUnitTreeNode) => void;
  onEdit: (node: PlanningUnitTreeNode) => void;
  onDelete: (node: PlanningUnitTreeNode) => void;
  typeName?: string;
}) {
  const hasChildren = node.children.length > 0;
  const isExpanded = expanded.has(node.id);
  const isSelected = selectedId === node.id;

  return (
    <div>
      <div
        className={cn(
          'group flex items-center gap-1 rounded-md py-1 pr-1 transition-colors',
          isSelected ? 'bg-primary/10' : 'hover:bg-surface-sunken'
        )}
        style={{ paddingLeft: `${depth * 16 + 4}px` }}
      >
        <button
          type="button"
          onClick={() => (hasChildren ? onToggle(node.id) : undefined)}
          className="flex h-6 w-6 shrink-0 items-center justify-center text-ink-caption"
          aria-label={isExpanded ? 'Collapse' : 'Expand'}
        >
          {hasChildren ? (
            <span className={cn('text-xs transition-transform', isExpanded && 'rotate-90')}>▶</span>
          ) : (
            <span className="h-1.5 w-1.5 rounded-full bg-border-subtle" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelect(node)}
          className="min-w-0 flex-1 text-left"
        >
          <div className="flex items-center gap-2">
            <span className="truncate text-body font-medium text-ink-primary">{node.name}</span>
            <span className="shrink-0 text-caption text-ink-caption">{node.code}</span>
            {typeName && (
              <span className="hidden shrink-0 text-caption text-ink-caption sm:inline">
                {typeName}
              </span>
            )}
            <span
              className={cn(
                'shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium uppercase',
                STATUS_STYLES[node.status] ?? STATUS_STYLES.planned
              )}
            >
              {node.status.replace('_', ' ')}
            </span>
          </div>
        </button>

        <div className="flex shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            type="button"
            title="Add child"
            onClick={() => onAddChild(node)}
            className="rounded p-1 text-ink-caption hover:bg-surface hover:text-primary"
          >
            +
          </button>
          <button
            type="button"
            title="Edit"
            onClick={() => onEdit(node)}
            className="rounded p-1 text-ink-caption hover:bg-surface hover:text-primary"
          >
            ✎
          </button>
          <button
            type="button"
            title="Delete"
            onClick={() => onDelete(node)}
            className="rounded p-1 text-ink-caption hover:bg-rose-50 hover:text-rose-600"
          >
            ×
          </button>
        </div>
      </div>

      {hasChildren && isExpanded && (
        <div>
          {node.children.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedId={selectedId}
              expanded={expanded}
              onToggle={onToggle}
              onSelect={onSelect}
              onAddChild={onAddChild}
              onEdit={onEdit}
              onDelete={onDelete}
              typeName={typeName}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function PlanningUnitTree({
  tree,
  types,
  typesLoading,
  selectedId,
  onSelect,
  onCreate,
  onUpdate,
  onDelete,
  onCreateType,
}: PlanningUnitTreeProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<{
    mode: 'create' | 'edit';
    parent?: PlanningUnitTreeNode | null;
    node?: PlanningUnitTreeNode | null;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [showTypeForm, setShowTypeForm] = useState(false);
  const [newTypeCode, setNewTypeCode] = useState('');
  const [newTypeName, setNewTypeName] = useState('');

  const typeById = useMemo(() => new Map(types.map((t) => [t.id, t])), [types]);

  const toggle = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = async (values: {
    code: string;
    name: string;
    planningUnitTypeId: string;
    status?: string;
  }) => {
    setSaving(true);
    try {
      if (dialog?.mode === 'create') {
        await onCreate(values, dialog.parent?.id ?? null);
      } else if (dialog?.node) {
        await onUpdate(dialog.node.id, values);
      }
      setDialog(null);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (node: PlanningUnitTreeNode) => {
    if (!(await confirmDelete({ title: 'Delete planning unit', itemName: node.name }))) return;
    await onDelete(node.id);
    if (selectedId === node.id) onSelect(null);
  };

  if (typesLoading) {
    return <p className="text-body text-ink-secondary">Loading Planning Unit types…</p>;
  }

  if (types.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border-subtle p-6 text-center">
        <p className="text-body text-ink-secondary">
          Define at least one Planning Unit type before building the hierarchy.
        </p>
        {onCreateType && (
          <div className="mx-auto mt-4 max-w-sm space-y-2 text-left">
            {!showTypeForm ? (
              <button
                type="button"
                onClick={() => setShowTypeForm(true)}
                className="w-full rounded-md bg-primary px-4 py-2 text-caption font-medium text-white hover:bg-primary-hover"
              >
                Add Planning Unit type
              </button>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await onCreateType({ code: newTypeCode.trim(), name: newTypeName.trim() });
                  setShowTypeForm(false);
                  setNewTypeCode('');
                  setNewTypeName('');
                }}
                className="space-y-2"
              >
                <input
                  placeholder="Code (e.g. tower)"
                  value={newTypeCode}
                  onChange={(e) => setNewTypeCode(e.target.value)}
                  className="w-full rounded-md border border-border-subtle px-3 py-2 text-body"
                  required
                />
                <input
                  placeholder="Label (e.g. Tower)"
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  className="w-full rounded-md border border-border-subtle px-3 py-2 text-body"
                  required
                />
                <button
                  type="submit"
                  className="w-full rounded-md bg-primary px-4 py-2 text-caption font-medium text-white"
                >
                  Create type
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-caption font-semibold uppercase tracking-wide text-ink-caption">
          Planning Units
        </h3>
        <button
          type="button"
          onClick={() => setDialog({ mode: 'create', parent: null })}
          className="rounded-md bg-primary px-3 py-1.5 text-caption font-medium text-white hover:bg-primary-hover"
        >
          Add root
        </button>
      </div>

      {tree.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border-subtle px-4 py-8 text-center text-body text-ink-secondary">
          No Planning Units yet. Add a root node (e.g. Tower A) to start.
        </p>
      ) : (
        <div className="rounded-lg border border-border-subtle bg-surface p-2">
          {tree.map((node) => (
            <TreeNode
              key={node.id}
              node={node}
              depth={0}
              selectedId={selectedId}
              expanded={expanded}
              onToggle={toggle}
              onSelect={onSelect}
              onAddChild={(n) => setDialog({ mode: 'create', parent: n })}
              onEdit={(n) => setDialog({ mode: 'edit', node: n })}
              onDelete={handleDelete}
              typeName={typeById.get(node.planningUnitTypeId)?.name}
            />
          ))}
        </div>
      )}

      {dialog && (
        <PlanningUnitFormDialog
          open
          mode={dialog.mode}
          types={types}
          parentNode={dialog.parent}
          initial={dialog.node}
          saving={saving}
          onClose={() => setDialog(null)}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}
