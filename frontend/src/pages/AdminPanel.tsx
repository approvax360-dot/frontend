import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import StatCard from '../components/admin/StatCard';
import UserTable from '../components/admin/UserTable';
import UserFormModal from '../components/admin/UserFormModal';
import StatusManager from '../components/admin/StatusManager';
import FlagManager from '../components/admin/FlagManager';
import DepartmentManager from '../components/admin/DepartmentManager';
import RoleManager from '../components/admin/RoleManager';
import {
  AdminUser,
  AdminUserPayload,
  createEmptyUserPayload,
  useAdminUsers,
} from '../hooks/useAdminUsers';

const AdminPanel = () => {
  const { user: currentUser } = useAuth();
  const { users, loading, error, createUser, updateUser, deleteUser } = useAdminUsers();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [formData, setFormData] = useState<AdminUserPayload>(createEmptyUserPayload());
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['users', 'departments', 'roles', 'status', 'flags'])
  );

  const toggleSection = (sectionId: string) => {
    setExpandedSections(prev => {
      const newSet = new Set(prev);
      if (newSet.has(sectionId)) {
        newSet.delete(sectionId);
      } else {
        newSet.add(sectionId);
      }
      return newSet;
    });
  };

  const resetForm = () => {
    setFormData(createEmptyUserPayload());
    setSelectedUser(null);
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const openCreateModal = () => {
    resetForm();
    setModalMode('create');
    setModalOpen(true);
  };

  const openEditModal = (user: AdminUser) => {
    setSelectedUser(user);
    setFormData({
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
      departmentId: user.departmentId || '',
      active: user.active,
    });
    setModalMode('edit');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    resetForm();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    try {
      if (modalMode === 'create') {
        await createUser(formData);
        alert('User created successfully!');
      } else if (selectedUser) {
        await updateUser(selectedUser.id, formData);
        alert('User updated successfully!');
      }
      closeModal();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to save user');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm('Are you sure you want to delete this user?')) return;
    try {
      await deleteUser(userId);
      alert('User deleted successfully!');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete user');
    }
  };

  const stats = useMemo(
    () => [
      { title: 'Total Users', value: users.length },
      { title: 'Active Users', value: users.filter((u) => u.active).length, color: 'text-emerald-400' },
      { title: 'Inactive Users', value: users.filter((u) => !u.active).length, color: 'text-rose-400' },
    ],
    [users]
  );

  if (currentUser?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-md">
          <h2 className="text-2xl font-bold text-red-600">Access Denied</h2>
          <p className="mt-2">You don't have permission to access this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-100">Admin Panel</h1>
          <p className="mt-2 text-slate-400">Manage users and system settings</p>
          
          {/* Approval Templates Button */}
          <div className="mt-4">
            <Link
              to="/admin/templates"
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Approval Templates
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {stats.map((card) => (
            <StatCard key={card.title} title={card.title} value={card.value} colorClass={card.color} />
          ))}
        </div>

        {/* User Management - Collapsible */}
        <div className="bg-slate-800/60 rounded-lg shadow-lg border border-slate-700 backdrop-blur-sm mb-6">
          <div className="px-6 py-4 border-b border-slate-700 flex justify-between items-center">
            <button
              onClick={() => toggleSection('users')}
              className="flex-1 flex justify-between items-center hover:bg-slate-700/30 transition -mx-6 -my-4 px-6 py-4"
            >
              <h2 className="text-xl font-semibold text-slate-100">User Management</h2>
              <svg
                className={`h-5 w-5 text-slate-400 transition-transform ${
                  expandedSections.has('users') ? 'rotate-90' : ''
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            {expandedSections.has('users') && (
              <button
                onClick={openCreateModal}
                className="bg-cyan-500 hover:bg-cyan-600 text-white px-4 py-2 rounded-md font-medium transition text-sm ml-4"
              >
                + Add New User
              </button>
            )}
          </div>
          {expandedSections.has('users') && (
            <div className="p-6">
              {loading ? (
                <div className="p-8 text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-400 mx-auto"></div>
                  <p className="mt-4 text-slate-400">Loading users...</p>
                </div>
              ) : error ? (
                <div className="p-8 text-center text-rose-400">{error}</div>
              ) : (
                <UserTable
                  users={users}
                  onEdit={openEditModal}
                  onDelete={handleDeleteUser}
                  currentUserId={currentUser?.id}
                />
              )}
            </div>
          )}
        </div>

        {/* Status Manager & Flag Manager - Collapsible */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
          <div className="bg-slate-800/60 rounded-lg shadow-lg border border-slate-700 backdrop-blur-sm">
            <button
              onClick={() => toggleSection('status')}
              className="w-full px-6 py-4 border-b border-slate-700 flex justify-between items-center hover:bg-slate-700/30 transition"
            >
              <h2 className="text-xl font-semibold text-slate-100">Status Manager</h2>
              <svg
                className={`h-5 w-5 text-slate-400 transition-transform ${
                  expandedSections.has('status') ? 'rotate-90' : ''
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            {expandedSections.has('status') && (
              <div>
                <StatusManager />
              </div>
            )}
          </div>

          <div className="bg-slate-800/60 rounded-lg shadow-lg border border-slate-700 backdrop-blur-sm">
            <button
              onClick={() => toggleSection('flags')}
              className="w-full px-6 py-4 border-b border-slate-700 flex justify-between items-center hover:bg-slate-700/30 transition"
            >
              <h2 className="text-xl font-semibold text-slate-100">Flag Manager</h2>
              <svg
                className={`h-5 w-5 text-slate-400 transition-transform ${
                  expandedSections.has('flags') ? 'rotate-90' : ''
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            {expandedSections.has('flags') && (
              <div>
                <FlagManager />
              </div>
            )}
          </div>
        </div>

        {/* Department Manager & Role Manager - Collapsible */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="bg-slate-800/60 rounded-lg shadow-lg border border-slate-700 backdrop-blur-sm">
            <button
              onClick={() => toggleSection('departments')}
              className="w-full px-6 py-4 border-b border-slate-700 flex justify-between items-center hover:bg-slate-700/30 transition"
            >
              <h2 className="text-xl font-semibold text-slate-100">Department Management</h2>
              <svg
                className={`h-5 w-5 text-slate-400 transition-transform ${
                  expandedSections.has('departments') ? 'rotate-90' : ''
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            {expandedSections.has('departments') && (
              <div>
                <DepartmentManager />
              </div>
            )}
          </div>

          <div className="bg-slate-800/60 rounded-lg shadow-lg border border-slate-700 backdrop-blur-sm">
            <button
              onClick={() => toggleSection('roles')}
              className="w-full px-6 py-4 border-b border-slate-700 flex justify-between items-center hover:bg-slate-700/30 transition"
            >
              <h2 className="text-xl font-semibold text-slate-100">Role Management</h2>
              <svg
                className={`h-5 w-5 text-slate-400 transition-transform ${
                  expandedSections.has('roles') ? 'rotate-90' : ''
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            {expandedSections.has('roles') && (
              <div>
                <RoleManager />
              </div>
            )}
          </div>
        </div>
      </div>

      <UserFormModal
        isOpen={modalOpen}
        onClose={closeModal}
        onSubmit={handleSubmit}
        formData={formData}
        onInputChange={handleInputChange}
        isEditMode={modalMode === 'edit'}
      />
    </div>
  );
};

export default AdminPanel;


