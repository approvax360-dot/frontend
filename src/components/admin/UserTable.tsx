import React, { useMemo } from 'react';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  additionalRoles?: string[];
  active: boolean;
}

interface UserTableProps {
  users: User[];
  onEdit: (user: User) => void;
  onDelete: (userId: string) => void;
  currentUserId?: string;
  searchQuery?: string;
}

const UserTable: React.FC<UserTableProps> = ({ users, onEdit, onDelete, currentUserId, searchQuery = '' }) => {
  const filteredUsers = useMemo(() => {
    if (!searchQuery.trim()) return users;
    const query = searchQuery.toLowerCase();
    return users.filter(user => 
      user.name.toLowerCase().includes(query) ||
      user.email.toLowerCase().includes(query)
    );
  }, [users, searchQuery]);
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-700">
        <thead className="bg-slate-800">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">
              Name
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">
              Email
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">
              Role
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">
              Status
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="bg-slate-800/50 divide-y divide-slate-700">
          {filteredUsers.length === 0 ? (
            <tr>
              <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                {searchQuery ? `No users found matching "${searchQuery}"` : 'No users found'}
              </td>
            </tr>
          ) : (
            filteredUsers.map((user) => (
            <tr key={user.id}>
              <td className="px-6 py-4 whitespace-nowrap">
                <div className="text-sm font-medium text-slate-100">{user.name}</div>
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <div className="text-sm text-slate-400">{user.email}</div>
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <div className="flex flex-wrap gap-1">
                <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-cyan-900/50 text-cyan-300">
                  {user.role}
                </span>
                  {user.additionalRoles && user.additionalRoles.length > 0 && (
                    <>
                      {user.additionalRoles.map((role: string, idx: number) => (
                        <span
                          key={idx}
                          className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-violet-900/50 text-violet-300"
                          title="Additional role"
                        >
                          {role}
                        </span>
                      ))}
                    </>
                  )}
                </div>
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <span
                  className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                    user.active
                      ? 'bg-emerald-900/50 text-emerald-300'
                      : 'bg-rose-900/50 text-rose-300'
                  }`}
                >
                  {user.active ? 'Active' : 'Discontinued'}
                </span>
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                <button
                  onClick={() => onEdit(user)}
                  className="text-cyan-400 hover:text-cyan-300 mr-4"
                >
                  Edit
                </button>
                <button
                  onClick={() => onDelete(user.id)}
                  className="text-rose-400 hover:text-rose-300"
                  disabled={user.id === currentUserId}
                >
                  Delete
                </button>
              </td>
            </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export default UserTable;
