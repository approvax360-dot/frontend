import React from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';

interface Task {
  id: string;
  title: string;
  status: string;
  createdAt: string;
  creator?: { name: string };
  department?: { name: string };
}

interface UnassignedTasksWidgetProps {
  tasks: Task[];
  onViewAll?: () => void;
}

const UnassignedTasksWidget: React.FC<UnassignedTasksWidgetProps> = ({ tasks, onViewAll }) => {
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/50 backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-slate-700 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-purple-500/20 p-2">
            <svg
              className="h-5 w-5 text-purple-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-100">Unassigned Tasks</h3>
            <p className="text-sm text-slate-400">{tasks.length} tasks need assignment</p>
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
          tasks.slice(0, 5).map((task) => (
            <Link
              key={task.id}
              to={`/tasks/${task.id}`}
              className="block px-6 py-4 transition-colors hover:bg-slate-800/70"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium text-slate-100 truncate">{task.title}</h4>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    {task.creator && (
                      <span className="flex items-center gap-1">
                        <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" />
                          <path
                            fillRule="evenodd"
                            d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z"
                            clipRule="evenodd"
                          />
                        </svg>
                        Created by {task.creator.name}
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
                  <span className="rounded-full px-2.5 py-1 text-xs font-semibold bg-purple-500/20 text-purple-400 border border-purple-500/30">
                    Unassigned
                  </span>
                  <span className="text-xs text-slate-500">
                    {format(new Date(task.createdAt), 'MMM d')}
                  </span>
                </div>
              </div>
            </Link>
          ))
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
            <p className="mt-2 text-sm text-slate-400">No unassigned tasks</p>
            <p className="text-xs text-slate-500">All tasks are assigned!</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default UnassignedTasksWidget;


