import React, { useState, useMemo } from 'react';
import UserCard from './UserCard';

interface User {
  id: string;
  name: string;
  email: string;
  role?: string;
  departmentId?: string | null;
}

interface Department {
  id: string;
  name: string;
}

interface DepartmentGroupProps {
  department: Department;
  users: User[];
  selectedUserIds: Set<string>;
  onUserToggle: (userId: string) => void;
  onSelectAll: (userIds: string[]) => void;
}

const DepartmentGroup: React.FC<DepartmentGroupProps> = ({
  department,
  users,
  selectedUserIds,
  onUserToggle,
  onSelectAll,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const departmentUsers = useMemo(() => {
    return users.filter((user) => user.departmentId === department.id);
  }, [users, department.id]);

  const selectedCount = useMemo(() => {
    return departmentUsers.filter((user) => selectedUserIds.has(user.id)).length;
  }, [departmentUsers, selectedUserIds]);

  const allSelected = departmentUsers.length > 0 && selectedCount === departmentUsers.length;
  const someSelected = selectedCount > 0 && selectedCount < departmentUsers.length;

  const handleSelectAll = () => {
    const userIds = departmentUsers.map((user) => user.id);
    if (allSelected) {
      // Deselect all
      userIds.forEach((id) => {
        if (selectedUserIds.has(id)) {
          onUserToggle(id);
        }
      });
    } else {
      // Select all
      onSelectAll(userIds);
    }
  };

  if (departmentUsers.length === 0) {
    return null;
  }

  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex w-full items-center justify-between p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
      >
        <div className="flex items-center gap-3">
          <svg
            className={`h-4 w-4 text-slate-500 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          <span className="font-medium text-slate-900 dark:text-slate-100">{department.name}</span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            ({departmentUsers.length} {departmentUsers.length === 1 ? 'user' : 'users'})
          </span>
        </div>
        <div className="flex items-center gap-2">
          {selectedCount > 0 && (
            <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
              {selectedCount} selected
            </span>
          )}
          <label
            className="flex items-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              type="checkbox"
              checked={allSelected}
              ref={(input) => {
                if (input) input.indeterminate = someSelected;
              }}
              onChange={handleSelectAll}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700"
              onClick={(e) => e.stopPropagation()}
            />
            <span className="text-xs text-slate-600 dark:text-slate-400">Select all</span>
          </label>
        </div>
      </button>
      {isExpanded && (
        <div className="border-t border-slate-200 p-3 space-y-2 dark:border-slate-700">
          {departmentUsers.map((user) => (
            <UserCard
              key={user.id}
              user={user}
              isSelected={selectedUserIds.has(user.id)}
              onToggle={() => onUserToggle(user.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default DepartmentGroup;

