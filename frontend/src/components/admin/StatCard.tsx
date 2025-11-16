import React from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  icon?: React.ReactNode;
  colorClass?: string;
}

const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon,
  colorClass = 'text-cyan-400',
}) => {
  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-800/60 p-6 shadow-lg backdrop-blur-sm">
      <div className="flex items-center justify-between">
        <div className="flex flex-col">
          <p className="text-sm font-medium uppercase tracking-wide text-slate-400">
            {title}
          </p>
          <p className="mt-2 text-4xl font-bold text-slate-100">{value}</p>
        </div>
        {icon && (
          <div className={`rounded-full bg-slate-700/50 p-4 ${colorClass}`}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
};

export default StatCard;
