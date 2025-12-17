import React from 'react';
import { Link } from 'react-router-dom';

interface AdminModuleCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick?: () => void;
  to?: string;
  comingSoon?: boolean;
}

const AdminModuleCard: React.FC<AdminModuleCardProps> = ({
  icon,
  title,
  description,
  onClick,
  to,
  comingSoon = false,
}) => {
  const baseClasses =
    'group relative flex items-start gap-4 rounded-xl border border-slate-200/60 dark:border-slate-700/60 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-5 shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5 dark:hover:bg-slate-800';

  const content = (
    <>
      <div className="flex-shrink-0 rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-600 dark:from-indigo-600 dark:to-indigo-700 p-3 text-white shadow-md">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          {!comingSoon && (
            <svg
              className="h-5 w-5 flex-shrink-0 text-slate-400 dark:text-slate-500 transition-transform group-hover:translate-x-1"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          )}
        </div>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{description}</p>
        {comingSoon && (
          <span className="mt-2 inline-block rounded-full bg-amber-100 dark:bg-amber-900/30 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-300">
            Coming Soon
          </span>
        )}
      </div>
    </>
  );

  if (comingSoon) {
    return (
      <div className={`${baseClasses} cursor-not-allowed opacity-60`}>
        {content}
      </div>
    );
  }

  if (to) {
    return (
      <Link to={to} className={baseClasses}>
        {content}
      </Link>
    );
  }

  return (
    <button onClick={onClick} className={`${baseClasses} w-full text-left`}>
      {content}
    </button>
  );
};

export default AdminModuleCard;

