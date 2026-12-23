import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { confirmDelete } from '../Common/confirmDelete';

interface Department {
  id: string;
  name: string;
  parentId?: string | null;
  parent?: {
    id: string;
    name: string;
  } | null;
  children?: {
    id: string;
    name: string;
  }[];
  isDiscontinued?: boolean;
  _count?: {
    users: number;
    tasks: number;
    children?: number;
  };
}

const DepartmentManager = () => {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [formData, setFormData] = useState({ name: '', parentId: '', isDiscontinued: false });

  useEffect(() => {
    fetchDepartments();
  }, []);

  const fetchDepartments = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/departments');
      setDepartments(response.data);
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Failed to load departments';
      setError(errorMessage);
      console.error('Error fetching departments:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      if (editingDept) {
        await api.put(`/departments/${editingDept.id}`, {
          name: formData.name,
          parentId: formData.parentId || null,
          isDiscontinued: formData.isDiscontinued,
        });
      } else {
        await api.post('/departments', {
          name: formData.name,
          parentId: formData.parentId || null,
          isDiscontinued: formData.isDiscontinued,
        });
      }
      setShowModal(false);
      setEditingDept(null);
      setFormData({ name: '', parentId: '', isDiscontinued: false });
      fetchDepartments();
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Failed to save department';
      setError(errorMessage);
      alert(errorMessage);
      console.error('Error saving department:', err);
    }
  };

  const handleEdit = (dept: Department) => {
    setEditingDept(dept);
    setFormData({
      name: dept.name,
      parentId: dept.parentId || '',
      isDiscontinued: dept.isDiscontinued || false,
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    const department = departments.find(d => d.id === id);
    const hasUsers = (department?._count?.users || 0) > 0;
    const hasTasks = (department?._count?.tasks || 0) > 0;
    const hasChildren = (department?._count?.children || 0) > 0 || (department?.children && department.children.length > 0);
    
    if (hasUsers || hasTasks || hasChildren) {
      let reason = '';
      if (hasUsers) reason = 'This department has assigned users. Please reassign or remove users first.';
      else if (hasTasks) reason = 'This department has assigned tasks. Please reassign or remove tasks first.';
      else if (hasChildren) reason = 'This department has child departments. Please delete or move child departments first.';
      
      alert(`Cannot delete department: ${reason}`);
      return;
    }
    
    if (!(await confirmDelete({ title: 'Delete department', message: 'This action cannot be undone.', itemName: department?.name }))) return;
    
    try {
      setError(null);
      await api.delete(`/departments/${id}`);
      fetchDepartments();
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Failed to delete department';
      setError(errorMessage);
      alert(errorMessage);
      console.error('Error deleting department:', err);
    }
  };

  const topLevelDepartments = departments.filter((d) => !d.parentId && !d.isDiscontinued);
  const getChildDepartments = (parentId: string) =>
    departments.filter((d) => d.parentId === parentId);

  return (
    <>
      <div className="px-6 py-4 flex justify-between items-center">
        <p className="text-sm text-slate-400">Manage organizational departments and hierarchy.</p>
        <button
          onClick={() => {
            setEditingDept(null);
            setFormData({ name: '', parentId: '', isDiscontinued: false });
            setShowModal(true);
          }}
          className="bg-cyan-500 hover:bg-cyan-600 text-white px-4 py-2 rounded-md font-medium transition text-sm"
        >
          + Add Department
        </button>
      </div>

      <div className="p-6">
        {loading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-400 mx-auto"></div>
          </div>
        ) : error ? (
          <div className="text-rose-400 text-center py-4">{error}</div>
        ) : departments.length === 0 ? (
          <div className="text-center py-8 text-slate-400">No departments found</div>
        ) : (
          <div className="space-y-2">
            {topLevelDepartments.map((dept) => (
              <DepartmentItem
                key={dept.id}
                department={dept}
                departments={departments}
                onEdit={handleEdit}
                onDelete={handleDelete}
                getChildren={getChildDepartments}
                level={0}
              />
            ))}
          </div>
        )}
      </div>

      {showModal && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4">
          <div className="bg-slate-800 rounded-lg shadow-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-700">
              <h3 className="text-lg font-semibold text-slate-100">
                {editingDept ? 'Edit Department' : 'Create Department'}
              </h3>
            </div>
            <form onSubmit={handleSubmit} className="p-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Department Name *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    className="w-full rounded-md border border-slate-600 bg-slate-700 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Parent Department (Optional)
                  </label>
                  <select
                    value={formData.parentId}
                    onChange={(e) => setFormData({ ...formData, parentId: e.target.value })}
                    className="w-full rounded-md border border-slate-600 bg-slate-700 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="">None (Top Level)</option>
                    {departments
                      .filter((d) => (!editingDept || d.id !== editingDept.id) && !d.isDiscontinued)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.isDiscontinued}
                    onChange={(e) => setFormData({ ...formData, isDiscontinued: e.target.checked })}
                    className="h-4 w-4 text-rose-600 bg-slate-700 border-slate-600 rounded focus:ring-rose-500"
                  />
                  <label className="ml-2 block text-sm text-slate-300">
                    Discontinue Department
                  </label>
                </div>
              </div>
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setEditingDept(null);
                    setFormData({ name: '', parentId: '', isDiscontinued: false });
                  }}
                  className="flex-1 rounded-md border border-slate-600 px-4 py-2 text-slate-300 hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-md bg-cyan-500 px-4 py-2 text-white hover:bg-cyan-600"
                >
                  {editingDept ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

const DepartmentItem = ({
  department,
  departments,
  onEdit,
  onDelete,
  getChildren,
  level,
}: {
  department: Department;
  departments: Department[];
  onEdit: (dept: Department) => void;
  onDelete: (id: string) => void;
  getChildren: (id: string) => Department[];
  level: number;
}) => {
  const children = getChildren(department.id);
  const hasChildren = children.length > 0;

  return (
    <div>
      <div
        className="flex items-center justify-between p-3 rounded-md hover:bg-slate-700/50 transition"
        style={{ paddingLeft: `${level * 24 + 12}px` }}
      >
        <div className="flex items-center gap-3 flex-1">
          {hasChildren && (
            <span className="text-slate-400 text-xs">📁</span>
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="text-slate-100 font-medium">{department.name}</span>
              {department.isDiscontinued && (
                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-rose-900/50 text-rose-300">
                  Discontinued
                </span>
              )}
            </div>
            <div className="text-xs text-slate-400">
              {department._count?.users || 0} users • {department._count?.tasks || 0} tasks
              {(department._count?.children || 0) > 0 || hasChildren ? ` • ${(department._count?.children || 0) + (hasChildren ? children.length : 0)} sub-departments` : ''}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => onEdit(department)}
            className="text-cyan-400 hover:text-cyan-300 px-2 py-1 text-sm"
          >
            Edit
          </button>
          <button
            onClick={() => onDelete(department.id)}
            className="text-rose-400 hover:text-rose-300 px-2 py-1 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={
              (department._count?.users || 0) > 0 || 
              (department._count?.tasks || 0) > 0 || 
              (department._count?.children || 0) > 0 ||
              hasChildren
            }
            title={
              (department._count?.users || 0) > 0 
                ? 'Cannot delete department with assigned users'
                : (department._count?.tasks || 0) > 0
                ? 'Cannot delete department with assigned tasks'
                : (department._count?.children || 0) > 0 || hasChildren
                ? 'Cannot delete department with child departments'
                : 'Delete department'
            }
          >
            Delete
          </button>
        </div>
      </div>
      {hasChildren && (
        <div className="ml-4">
          {children.map((child) => (
            <DepartmentItem
              key={child.id}
              department={child}
              departments={departments}
              onEdit={onEdit}
              onDelete={onDelete}
              getChildren={getChildren}
              level={level + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default DepartmentManager;

