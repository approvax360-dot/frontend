import React from 'react';
import { Link } from 'react-router-dom';

interface StatCardProps {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  color: 'blue' | 'red' | 'amber' | 'green' | 'indigo' | 'rose' | 'purple';
  subText?: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  onClick?: () => void;
  href?: string;
}

const colorClasses = {
  blue: {
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/20',
    text: 'text-blue-400',
    iconBg: 'bg-blue-500/20',
  },
  red: {
    bg: 'bg-red-500/10',
    border: 'border-red-500/20',
    text: 'text-red-400',
    iconBg: 'bg-red-500/20',
  },
  amber: {
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/20',
    text: 'text-amber-400',
    iconBg: 'bg-amber-500/20',
  },
  green: {
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/20',
    text: 'text-emerald-400',
    iconBg: 'bg-emerald-500/20',
  },
  indigo: {
    bg: 'bg-indigo-500/10',
    border: 'border-indigo-500/20',
    text: 'text-indigo-400',
    iconBg: 'bg-indigo-500/20',
  },
  rose: {
    bg: 'bg-rose-500/10',
    border: 'border-rose-500/20',
    text: 'text-rose-400',
    iconBg: 'bg-rose-500/20',
  },
  purple: {
    bg: 'bg-purple-500/10',
    border: 'border-purple-500/20',
    text: 'text-purple-400',
    iconBg: 'bg-purple-500/20',
  },
};

const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon,
  color,
  subText,
  trend,
  onClick,
  href,
}) => {
  // Safety check: fallback to blue if color is invalid
  const colors = colorClasses[color] || colorClasses.blue;
  const content = (
    <div
      className={`group relative overflow-hidden rounded-xl border ${colors.border} ${colors.bg} p-6 transition-all hover:scale-[1.02] hover:shadow-lg cursor-pointer`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-slate-400 dark:text-slate-500">{title}</p>
          <p className={`mt-2 text-3xl font-bold ${colors.text}`}>{value}</p>
          {subText && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subText}</p>
          )}
          {trend && (
            <div className="mt-2 flex items-center gap-1">
              <svg
                className={`h-4 w-4 ${trend.isPositive ? 'text-emerald-400' : 'text-red-400'}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                {trend.isPositive ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                )}
              </svg>
              <span
                className={`text-xs font-medium ${
                  trend.isPositive ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {Math.abs(trend.value)}%
              </span>
            </div>
          )}
        </div>
        <div className={`rounded-lg ${colors.iconBg} p-3`}>{icon}</div>
      </div>
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
    </div>
  );

  if (href) {
    return <Link to={href}>{content}</Link>;
  }

  return content;
};

export default StatCard;

