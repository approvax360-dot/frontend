import { useEffect, useState } from 'react';

interface ConfidenceHeaderProps {
  data: {
    systemHealth: string;
    currentTime: string;
    tasksTouchedToday: {
      created: number;
      approved: number;
      completed: number;
      total: number;
    };
    avgApprovalTurnaround: number;
  };
}

const ConfidenceHeader = ({ data }: ConfidenceHeaderProps) => {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-gradient-to-r from-white/80 to-slate-50/80 dark:from-slate-800/40 dark:to-slate-900/40 backdrop-blur-xl shadow-lg shadow-slate-200/50 dark:shadow-slate-900/50 p-6">
      <div className="flex flex-wrap items-center justify-between gap-6">
        {/* System Health */}
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 dark:from-emerald-500 dark:to-emerald-700 shadow-lg">
            <svg
              className="h-6 w-6 text-white"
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
          </div>
          <div>
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">System Health</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{data.systemHealth}</p>
          </div>
        </div>

        {/* Current Time */}
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Current Time</p>
            <p className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {currentTime.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {currentTime.toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </p>
          </div>
        </div>

        {/* Tasks Touched Today */}
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Tasks Touched Today</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{data.tasksTouchedToday.total}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {data.tasksTouchedToday.created} created • {data.tasksTouchedToday.approved} approved •{' '}
              {data.tasksTouchedToday.completed} completed
            </p>
          </div>
        </div>

        {/* Avg Approval Turnaround */}
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Avg Approval Turnaround</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{data.avgApprovalTurnaround}h</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Rolling 7 days</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConfidenceHeader;

