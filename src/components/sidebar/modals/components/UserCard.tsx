import React from 'react';

interface User {
  id: string;
  name: string;
  email: string;
  role?: string;
  departmentId?: string | null;
}

interface UserCardProps {
  user: User;
  isSelected: boolean;
  onToggle: () => void;
  disabled?: boolean;
}

// Generate a color based on user name for consistent avatar colors
const getAvatarColor = (name: string): string => {
  const colors = [
    'bg-indigo-500',
    'bg-purple-500',
    'bg-pink-500',
    'bg-rose-500',
    'bg-orange-500',
    'bg-amber-500',
    'bg-lime-500',
    'bg-emerald-500',
    'bg-cyan-500',
    'bg-blue-500',
  ];
  const index = name.charCodeAt(0) % colors.length;
  return colors[index];
};

// Get user initials
const getInitials = (name: string): string => {
  const parts = name.trim().split(' ');
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
};

const UserCard: React.FC<UserCardProps> = ({ user, isSelected, onToggle, disabled = false }) => {
  const avatarColor = getAvatarColor(user.name);
  const initials = getInitials(user.name);

  return (
    <label
      className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-all ${
        isSelected
          ? 'border-indigo-500 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-900/20'
          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600 dark:hover:bg-slate-700/50'
      } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
    >
      <input
        type="checkbox"
        checked={isSelected}
        onChange={onToggle}
        disabled={disabled}
        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700"
      />
      <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${avatarColor} text-sm font-semibold text-white`}>
        {initials}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
            {user.name}
          </p>
          {user.role && user.role !== 'user' && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              {user.role}
            </span>
          )}
        </div>
        <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
      </div>
    </label>
  );
};

export default UserCard;

