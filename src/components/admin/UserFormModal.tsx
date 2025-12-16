import React, { useEffect, useState } from 'react';
import api from '../../services/api';

interface FormData {
  name: string;
  email: string;
  password?: string;
  role: string;
  additionalRoles?: string[];
  departmentId?: string;
  active: boolean;
}

interface Department {
  id: string;
  name: string;
  isDiscontinued?: boolean;
}

interface UserFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  formData: FormData;
  onInputChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  isEditMode?: boolean;
}

const UserFormModal: React.FC<UserFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  formData,
  onInputChange,
  isEditMode = false,
}) => {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loadingDepts, setLoadingDepts] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const fetchDepartments = async () => {
        try {
          setLoadingDepts(true);
          const response = await api.get('/departments');
          setDepartments(response.data || []);
        } catch (error) {
          console.error('Failed to fetch departments:', error);
        } finally {
          setLoadingDepts(false);
        }
      };
      fetchDepartments();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 backdrop-blur-sm">
      <div className="bg-slate-800 rounded-lg shadow-xl p-6 w-full max-w-md border border-slate-700">
        <h3 className="text-lg font-semibold mb-4 text-slate-100">
          {isEditMode ? 'Edit User' : 'Add New User'}
        </h3>
        <form onSubmit={onSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300">Name</label>
              <input
                type="text"
                name="name"
                required
                value={formData.name}
                onChange={onInputChange}
                className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm px-3 py-2 text-slate-100 focus:ring-cyan-500 focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300">Email</label>
              <input
                type="email"
                name="email"
                required
                value={formData.email}
                onChange={onInputChange}
                className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm px-3 py-2 text-slate-100 focus:ring-cyan-500 focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300">
                {isEditMode ? 'Password (leave blank to keep current)' : 'Password'}
              </label>
              <input
                type="password"
                name="password"
                required={!isEditMode}
                value={formData.password || ''}
                onChange={onInputChange}
                className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm px-3 py-2 text-slate-100 focus:ring-cyan-500 focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Role
                <span className="ml-2 text-xs text-slate-400 font-normal">
                  (Primary role - determines main access)
                </span>
              </label>
              <select
                name="role"
                value={formData.role}
                onChange={onInputChange}
                className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm px-3 py-2 text-slate-100 focus:ring-cyan-500 focus:border-cyan-500"
              >
                <optgroup label="Task Management Roles">
                  <option value="assignee">Assignee - Can be assigned tasks</option>
                  <option value="creator">Creator - Can create and manage tasks</option>
                  <option value="hod">HOD - Department Head (task approver)</option>
                  <option value="cfo">CFO - Chief Financial Officer (task approver)</option>
                </optgroup>
                <optgroup label="System Roles">
                  <option value="admin">Admin - Full system access</option>
                </optgroup>
              </select>
              <p className="mt-1 text-xs text-slate-400">
                💡 Tip: Cheque management roles (creator, director, accounts, approver, reception) are assigned in Cheque Workflow Templates, not here.
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300">Department</label>
              <select
                name="departmentId"
                value={formData.departmentId || ''}
                onChange={onInputChange}
                className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm px-3 py-2 text-slate-100 focus:ring-cyan-500 focus:border-cyan-500"
                disabled={loadingDepts}
              >
                <option value="">No Department</option>
                {departments
                  .filter((dept) => !dept.isDiscontinued)
                  .map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Additional Roles
                <span className="ml-2 text-xs text-slate-400 font-normal">
                  (Optional - users can have multiple roles)
                </span>
              </label>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-3">
                  {['assignee', 'creator', 'hod', 'cfo', 'director', 'accounts', 'reception'].map((role) => (
                    <label key={role} className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.additionalRoles?.includes(role) || false}
                        onChange={(e) => {
                          const currentRoles = formData.additionalRoles || [];
                          if (e.target.checked) {
                            onInputChange({
                              target: {
                                name: 'additionalRoles',
                                value: [...currentRoles, role],
                              },
                            } as any);
                          } else {
                            onInputChange({
                              target: {
                                name: 'additionalRoles',
                                value: currentRoles.filter((r) => r !== role),
                              },
                            } as any);
                          }
                        }}
                        disabled={formData.role === role}
                        className="h-4 w-4 text-cyan-600 bg-slate-700 border-slate-600 rounded focus:ring-cyan-500"
                      />
                      <span className="text-sm text-slate-300 capitalize">
                        {role}
                        {formData.role === role && (
                          <span className="ml-1 text-xs text-slate-500">(primary)</span>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Select additional roles this user should have. Primary role is already set above.
                </p>
              </div>
            </div>
            <div className="flex items-center">
              <input
                type="checkbox"
                name="active"
                checked={formData.active}
                onChange={onInputChange}
                className="h-4 w-4 text-cyan-600 bg-slate-700 border-slate-600 rounded focus:ring-cyan-500"
              />
              <label className="ml-2 block text-sm text-slate-300">
                {formData.active ? 'Active' : 'Discontinued'}
              </label>
              <span className="ml-2 text-xs text-slate-400">
                (Uncheck to discontinue user)
              </span>
            </div>
          </div>
          <div className="mt-6 flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-600 rounded-md text-slate-300 hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-cyan-600 text-white rounded-md hover:bg-cyan-700"
            >
              {isEditMode ? 'Update User' : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UserFormModal;
