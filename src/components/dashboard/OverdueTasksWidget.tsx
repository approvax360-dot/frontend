import React from 'react';
import { Link } from 'react-router-dom';
import { format, differenceInDays } from 'date-fns';

interface Task {
  id: string;
  title: string;
  status: string;
  createdAt: string;
  dueDate?: string | null;
  creator?: { name: string };
  assignee?: { name: string };
  department?: { name: string };
}

interface OverdueTasksWidgetProps {
  tasks: Task[];
  onViewAll?: () => void;
}

const OverdueTasksWidget: React.FC<OverdueTasksWidgetProps> = ({ tasks, onViewAll }) => {
  const getDaysOverdue = (task: Task) => {
    if (task.dueDate) {
      return differenceInDays(new Date(), new Date(task.dueDate));
    }
    return differenceInDays(new Date(), new Date(task.createdAt)) - 7;
  };

  const getSeverityColor = (days: number) => {
    if (days > 14) return 'text-red-400 bg-red-500/20 border-red-500/30';
    if (days > 7) return 'text-orange-400 bg-orange-500/20 border-orange-500/30';
    return 'text-amber-400 bg-amber-500/20 border-amber-500/30';
  };

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/50 backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-slate-700 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-red-500/20 p-2">
            <svg
              className="h-5 w-5 text-red-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-100">Overdue Tasks</h3>
            <p className="text-sm text-slate-400">{tasks.length} tasks need attention</p>
          </div>
        </div>
        {onViewAll && (
          <button
            onClick={onViewAll}
            className="text-sm font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
          >
            View All
          </button>
        )}
      </div>

      <div className="divide-y divide-slate-700">
        {tasks.length > 0 ? (
          tasks.slice(0, 5).map((task) => {
            const daysOverdue = getDaysOverdue(task);
            return (
              <Link
                key={task.id}
                to={`/tasks/${task.id}`}
                className="block px-6 py-4 transition-colors hover:bg-slate-800/70"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-slate-100 truncate">{task.title}</h4>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      {task.assignee && (
                        <span className="flex items-center gap-1">
                          <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M10 9a3 3 0 100-6 3 3 0 000 6zM6 9a7 7 0 1114 0H6z" />
                          </svg>
                          {task.assignee.name}
                        </span>
                      )}
                      {task.department && (
                        <span className="flex items-center gap-1">
                          <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M2 6a2 2 0 012-2h12a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
                          </svg>
                          {task.department.name}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold border ${getSeverityColor(
                        daysOverdue
                      )}`}
                    >
                      {daysOverdue}d overdue
                    </span>
                    <span className="text-xs text-slate-500">
                      {format(new Date(task.createdAt), 'MMM d')}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })
        ) : (
          <div className="px-6 py-12 text-center">
            <svg
              className="mx-auto h-12 w-12 text-slate-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <p className="mt-2 text-sm text-slate-400">No overdue tasks</p>
            <p className="text-xs text-slate-500">Great job staying on top of things!</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default OverdueTasksWidget;


