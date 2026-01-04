import React from 'react';
import { Link } from 'react-router-dom';
import { Subtask } from '../../services/subtaskApi';
import SubtaskBadge from './SubtaskBadge';
import { format } from 'date-fns';

interface SubtaskCardProps {
  subtask: Subtask;
  onClick?: () => void;
  showParentTask?: boolean;
  onDelete?: (subtaskId: string) => void;
  canDelete?: boolean;
}

const SubtaskCard: React.FC<SubtaskCardProps> = ({ 
  subtask, 
  onClick, 
  showParentTask = false,
  onDelete,
  canDelete = false
}) => {
  const isOverdue = subtask.dueDate && 
    new Date(subtask.dueDate) < new Date() && 
    subtask.status !== 'completed';

  const getDueDateColor = () => {
    if (!subtask.dueDate) return 'text-slate-500 dark:text-slate-400';
    if (subtask.status === 'completed') return 'text-emerald-600 dark:text-emerald-400';
    if (isOverdue) return 'text-rose-600 dark:text-rose-400';
    
    const daysUntilDue = Math.ceil(
      (new Date(subtask.dueDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    );
    
    if (daysUntilDue <= 2) return 'text-amber-600 dark:text-amber-400';
    return 'text-slate-600 dark:text-slate-400';
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onDelete && confirm('Delete this subtask? This action cannot be undone.')) {
      onDelete(subtask.id);
    }
  };

  return (
    <div className="relative group">
      <Link 
        to={`/subtasks/${subtask.id}`}
        className="block p-4 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all hover:shadow-sm cursor-pointer"
        onClick={onClick}
      >
      <div className="flex items-start gap-3">
        {/* Status checkbox */}
        <div className="mt-1 flex-shrink-0">
          <input
            type="checkbox"
            checked={subtask.status === 'completed'}
            readOnly
            className="w-4 h-4 text-indigo-600 bg-slate-100 dark:bg-slate-700 border-slate-300 dark:border-slate-600 rounded focus:ring-indigo-500 cursor-pointer"
          />
        </div>
        
        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className={`font-medium text-slate-900 dark:text-slate-100 ${
              subtask.status === 'completed' ? 'line-through text-slate-500 dark:text-slate-400' : ''
            }`}>
              {subtask.title}
            </h4>
            <SubtaskBadge status={subtask.status} size="sm" />
            {isOverdue && (
              <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                ⏰ Overdue
              </span>
            )}
            {subtask._count && subtask._count.comments > 0 && (
              <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                {subtask._count.comments}
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-3 mt-2 text-sm text-slate-600 dark:text-slate-400 flex-wrap">
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              {subtask.assignee?.name || 'Unassigned'}
            </span>
            
            {subtask.dueDate && (
              <span className={`flex items-center gap-1 ${getDueDateColor()}`}>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                {format(new Date(subtask.dueDate), 'MMM d, yyyy')}
              </span>
            )}
            
            {subtask.estimatedHours && (
              <span className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {subtask.estimatedHours}h
              </span>
            )}
          </div>
          
          {/* Parent task info (for "My Subtasks" view) */}
          {showParentTask && subtask.parentTask && (
            <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <span>↳ Parent:</span>
              <Link 
                to={`/tasks/${subtask.parentTask.id}`}
                className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                onClick={(e) => e.stopPropagation()}
              >
                {subtask.parentTask.title}
              </Link>
            </div>
          )}
          
          {/* Blocked indicator */}
          {subtask.status === 'blocked' && subtask.blockedBy && subtask.blockedBy.length > 0 && (
            <div className="mt-2 px-2 py-1 rounded bg-amber-50 dark:bg-amber-900/20 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-1">
              <span className="font-medium">🔗 Blocked by:</span>
              <span className="flex-1">
                {subtask.blockedBy.map((dep, idx) => (
                  <span key={dep.id}>
                    {idx > 0 && ', '}
                    {dep.dependsOn?.title}
                  </span>
                ))}
              </span>
            </div>
          )}
        </div>
      </div>
    </Link>
    
    {/* Delete button - only visible to admin and task creator */}
    {canDelete && onDelete && (
      <button
        onClick={handleDelete}
        className="absolute top-3 right-3 p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
        title="Delete subtask"
        aria-label="Delete subtask"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>
    )}
    </div>
  );
};

export default SubtaskCard;

