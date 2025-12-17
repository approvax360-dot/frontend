import React from 'react';

interface AdminStatCardProps {
  title: string;
  value: number;
  colorClass?: string;
}

const AdminStatCard: React.FC<AdminStatCardProps> = ({ title, value, colorClass }) => {
  return (
    <div className="rounded-xl border border-slate-200/60 dark:border-slate-700/60 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-4 shadow-sm transition-all hover:shadow-md">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{title}</p>
      <p className={`mt-2 text-3xl font-bold ${colorClass || 'text-slate-900 dark:text-slate-100'}`}>{value}</p>
    </div>
  );
};

export default AdminStatCard;

