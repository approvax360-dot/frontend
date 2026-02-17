import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';

interface Task {
  id: string;
  title: string;
  status: string;
  createdAt: string;
  creator: { id: string; name: string; email: string; active: boolean };
  assignee: { id: string; name: string; email: string; active: boolean } | null;
  department: { id: string; name: string } | null;
  approvers?: Array<{
    id: string;
    levelOrder: number;
    status: string;
    approver: { id: string; name: string; email: string; active: boolean };
  }>;
}

interface InactiveUser {
  id: string;
  name: string;
  email: string;
  role: string;
  department: { id: string; name: string } | null;
  counts: {
    assignedTasks: number;
    createdTasks: number;
    pendingApprovals: number;
    subtaskAssignee: number;
    subtaskCreator: number;
    checklistAssignee: number;
    documentCreator: number;
  };
}

const ApprovalManagement: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'replace-user'>('overview');
  
  // Overview data
  const [tasksWithoutApprovers, setTasksWithoutApprovers] = useState<Task[]>([]);
  const [tasksWithInactiveApprovers, setTasksWithInactiveApprovers] = useState<Task[]>([]);
  const [stuckApprovals, setStuckApprovals] = useState<Task[]>([]);
  const [summary, setSummary] = useState<any>(null);

  // Replace User data
  const [inactiveUsers, setInactiveUsers] = useState<InactiveUser[]>([]);
  const [selectedOldUser, setSelectedOldUser] = useState<string>('');
  const [selectedNewUser, setSelectedNewUser] = useState<string>('');
  const [replaceType, setReplaceType] = useState<'tasks' | 'approvals'>('tasks');
  const [tasksReplaceType, setTasksReplaceType] = useState<'assignee' | 'creator' | 'both'>('assignee');
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [replacing, setReplacing] = useState(false);

  useEffect(() => {
    if (user?.role !== 'admin') {
      navigate('/dashboard');
      return;
    }
    fetchData();
    fetchInactiveUsers();
    fetchAllUsers();
  }, [user, navigate]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const response = await api.get('/tasks/admin/approval-management');
      setTasksWithoutApprovers(response.data.tasksWithoutApprovers || []);
      setTasksWithInactiveApprovers(response.data.tasksWithInactiveApprovers || []);
      setStuckApprovals(response.data.stuckApprovals || []);
      setSummary(response.data.summary || {});
    } catch (error: any) {
      console.error('Failed to fetch approval management data:', error);
      alert(error.response?.data?.error || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const fetchInactiveUsers = async () => {
    try {
      const response = await api.get('/tasks/admin/inactive-users');
      setInactiveUsers(response.data || []);
    } catch (error: any) {
      console.error('Failed to fetch inactive users:', error);
    }
  };

  const fetchAllUsers = async () => {
    try {
      const response = await api.get('/users?includeInactive=false');
      setAllUsers(response.data || []);
    } catch (error: any) {
      console.error('Failed to fetch users:', error);
    }
  };

  const handleReplaceUser = async () => {
    if (!selectedOldUser || !selectedNewUser) {
      alert('Please select both old and new users');
      return;
    }

    if (selectedOldUser === selectedNewUser) {
      alert('Old and new user cannot be the same');
      return;
    }

    const scope = replaceType === 'tasks'
      ? `This will transfer ${tasksReplaceType === 'both' ? 'assignee + creator/owner' : tasksReplaceType} across tasks, subtasks, checklists & documents.`
      : 'This will replace the user in all pending approvals.';
    if (!confirm(`Are you sure? ${scope}\n\nThis action cannot be undone.`)) {
      return;
    }

    try {
      setReplacing(true);
      
      if (replaceType === 'tasks') {
        await api.post('/tasks/admin/replace-user-tasks', {
          oldUserId: selectedOldUser,
          newUserId: selectedNewUser,
          replaceType: tasksReplaceType,
        });
        alert('Ownership transferred successfully across tasks, subtasks, checklists & documents!');
      } else {
        await api.post('/tasks/admin/replace-user-approvals', {
          oldUserId: selectedOldUser,
          newUserId: selectedNewUser,
        });
        alert('User replaced successfully in approvals!');
      }

      // Refresh data
      fetchData();
      fetchInactiveUsers();
      setSelectedOldUser('');
      setSelectedNewUser('');
    } catch (error: any) {
      console.error('Failed to replace user:', error);
      alert(error.response?.data?.error || 'Failed to replace user');
    } finally {
      setReplacing(false);
    }
  };

  const handleAddApprovers = async (taskId: string) => {
    // Navigate to task detail with modal open
    navigate(`/tasks/${taskId}?action=add-approvers`);
  };

  const handleOverrideApproval = async (taskId: string, approverId: string, action: 'approve' | 'reject') => {
    try {
      await api.post(`/tasks/${taskId}/approvers/override`, {
        approverId,
        action,
      });
      alert(`Approval ${action === 'approve' ? 'approved' : 'rejected'} successfully!`);
      fetchData();
    } catch (error: any) {
      console.error('Failed to override approval:', error);
      alert(error.response?.data?.error || 'Failed to override approval');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900">
        <div className="text-center">
          <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
          <p className="text-slate-400">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-100">Approval Management</h1>
          <p className="mt-2 text-slate-400">Manage task approvals and replace users for employees who left</p>
        </div>

        {/* Tabs */}
        <div className="mb-6 border-b border-slate-700">
          <div className="flex space-x-8">
            <button
              onClick={() => setActiveTab('overview')}
              className={`border-b-2 px-1 py-4 font-medium transition-colors ${
                activeTab === 'overview'
                  ? 'border-indigo-500 text-indigo-400'
                  : 'border-transparent text-slate-400 hover:border-slate-600 hover:text-slate-300'
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => setActiveTab('replace-user')}
              className={`border-b-2 px-1 py-4 font-medium transition-colors ${
                activeTab === 'replace-user'
                  ? 'border-indigo-500 text-indigo-400'
                  : 'border-transparent text-slate-400 hover:border-slate-600 hover:text-slate-300'
              }`}
            >
              Replace User
            </button>
          </div>
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-lg border border-slate-700 bg-slate-800 p-6">
                <div className="text-2xl font-bold text-red-400">{summary?.noApprovers || 0}</div>
                <div className="mt-1 text-sm text-slate-400">Tasks Without Approvers</div>
              </div>
              <div className="rounded-lg border border-slate-700 bg-slate-800 p-6">
                <div className="text-2xl font-bold text-yellow-400">{summary?.inactiveApprovers || 0}</div>
                <div className="mt-1 text-sm text-slate-400">Tasks with Inactive Approvers</div>
              </div>
              <div className="rounded-lg border border-slate-700 bg-slate-800 p-6">
                <div className="text-2xl font-bold text-orange-400">{summary?.stuckApprovals || 0}</div>
                <div className="mt-1 text-sm text-slate-400">Stuck Approvals</div>
              </div>
            </div>

            {/* Tasks Without Approvers */}
            {tasksWithoutApprovers.length > 0 && (
              <div className="rounded-lg border border-slate-700 bg-slate-800 p-6">
                <h2 className="mb-4 text-xl font-semibold">Tasks Without Approvers</h2>
                <div className="space-y-3">
                  {tasksWithoutApprovers.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-900 p-4"
                    >
                      <div className="flex-1">
                        <div className="font-medium">{task.title}</div>
                        <div className="mt-1 text-sm text-slate-400">
                          Created by {task.creator.name} • Status: {task.status}
                        </div>
                      </div>
                      <button
                        onClick={() => handleAddApprovers(task.id)}
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                      >
                        Add Approvers
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tasks with Inactive Approvers */}
            {tasksWithInactiveApprovers.length > 0 && (
              <div className="rounded-lg border border-slate-700 bg-slate-800 p-6">
                <h2 className="mb-4 text-xl font-semibold">Tasks with Inactive Approvers</h2>
                <div className="space-y-4">
                  {tasksWithInactiveApprovers.map((task) => (
                    <div
                      key={task.id}
                      className="rounded-lg border border-slate-700 bg-slate-900 p-4"
                    >
                      <div className="mb-3 font-medium">{task.title}</div>
                      <div className="space-y-2">
                        {task.approvers
                          ?.filter((a) => !a.approver.active && a.status === 'pending')
                          .map((approver) => (
                            <div
                              key={approver.id}
                              className="flex items-center justify-between rounded bg-slate-800 p-3"
                            >
                              <div>
                                <span className="text-sm text-slate-400">Level {approver.levelOrder}:</span>
                                <span className="ml-2 text-red-400 line-through">
                                  {approver.approver.name} (Inactive)
                                </span>
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => navigate(`/tasks/${task.id}?action=replace-approver&approverId=${approver.id}`)}
                                  className="rounded bg-yellow-600 px-3 py-1 text-sm text-white hover:bg-yellow-700"
                                >
                                  Replace
                                </button>
                                <button
                                  onClick={() => handleOverrideApproval(task.id, approver.id, 'approve')}
                                  className="rounded bg-green-600 px-3 py-1 text-sm text-white hover:bg-green-700"
                                >
                                  Approve
                                </button>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Stuck Approvals */}
            {stuckApprovals.length > 0 && (
              <div className="rounded-lg border border-slate-700 bg-slate-800 p-6">
                <h2 className="mb-4 text-xl font-semibold">Stuck Approvals (30+ days)</h2>
                <div className="space-y-3">
                  {stuckApprovals.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-900 p-4"
                    >
                      <div className="flex-1">
                        <div className="font-medium">{task.title}</div>
                        <div className="mt-1 text-sm text-slate-400">
                          Pending since {new Date(task.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <button
                        onClick={() => navigate(`/tasks/${task.id}`)}
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                      >
                        View Task
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Replace User Tab */}
        {activeTab === 'replace-user' && (
          <div className="rounded-lg border border-slate-700 bg-slate-800 p-6">
            <h2 className="mb-6 text-xl font-semibold">Replace User for Employees Who Left</h2>

            {/* Inactive Users List */}
            {inactiveUsers.length > 0 && (
              <div className="mb-6">
                <h3 className="mb-3 text-lg font-medium">Inactive Users</h3>
                <div className="space-y-2">
                  {inactiveUsers.map((user) => (
                    <div
                      key={user.id}
                      className="rounded-lg border border-slate-700 bg-slate-900 p-4"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-medium">{user.name}</div>
                          <div className="text-sm text-slate-400">{user.email} • {user.role}</div>
                          <div className="mt-2 text-xs text-slate-500">
                            {user.counts.assignedTasks} assigned tasks • {user.counts.createdTasks} created tasks • {user.counts.pendingApprovals} pending approvals
                          </div>
                          {(user.counts.subtaskAssignee > 0 || user.counts.subtaskCreator > 0 || user.counts.checklistAssignee > 0 || user.counts.documentCreator > 0) && (
                            <div className="mt-1 text-xs text-amber-500">
                              {user.counts.subtaskAssignee > 0 && <span>{user.counts.subtaskAssignee} subtask assignments • </span>}
                              {user.counts.subtaskCreator > 0 && <span>{user.counts.subtaskCreator} subtasks created • </span>}
                              {user.counts.checklistAssignee > 0 && <span>{user.counts.checklistAssignee} checklist items • </span>}
                              {user.counts.documentCreator > 0 && <span>{user.counts.documentCreator} documents owned</span>}
                            </div>
                          )}
                        </div>
                        <button
                          onClick={() => setSelectedOldUser(user.id)}
                          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                        >
                          Select to Replace
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Replace Form */}
            <div className="rounded-lg border border-slate-700 bg-slate-900 p-6">
              <h3 className="mb-4 text-lg font-medium">Replace User</h3>
              
              <div className="space-y-4">
                {/* Replace Type Selection */}
                <div>
                  <label className="mb-2 block text-sm font-medium">Replace In</label>
                  <div className="flex gap-4">
                    <label className="flex items-center">
                      <input
                        type="radio"
                        value="tasks"
                        checked={replaceType === 'tasks'}
                        onChange={(e) => setReplaceType(e.target.value as 'tasks' | 'approvals')}
                        className="mr-2"
                      />
                      Transfer Ownership (Tasks, Subtasks, Checklists & Documents)
                    </label>
                    <label className="flex items-center">
                      <input
                        type="radio"
                        value="approvals"
                        checked={replaceType === 'approvals'}
                        onChange={(e) => setReplaceType(e.target.value as 'tasks' | 'approvals')}
                        className="mr-2"
                      />
                      Replace Approver Only
                    </label>
                  </div>
                </div>

                {/* Tasks Replace Type (if tasks selected) */}
                {replaceType === 'tasks' && (
                  <div>
                    <label className="mb-2 block text-sm font-medium">What to Transfer</label>
                    <select
                      value={tasksReplaceType}
                      onChange={(e) => setTasksReplaceType(e.target.value as 'assignee' | 'creator' | 'both')}
                      className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-slate-100"
                    >
                      <option value="assignee">Assignee Only (tasks, subtasks, checklists)</option>
                      <option value="creator">Owner/Creator Only (tasks, subtasks, checklists, documents)</option>
                      <option value="both">Both Assignee & Owner — Full Transfer</option>
                    </select>
                  </div>
                )}

                {/* Scope info */}
                {replaceType === 'tasks' && (
                  <div className="rounded-lg border border-blue-800 bg-blue-900/30 p-3 text-xs text-blue-300">
                    <strong>Scope:</strong> This will transfer {tasksReplaceType === 'assignee' ? 'assignee' : tasksReplaceType === 'creator' ? 'creator/owner' : 'both assignee & creator/owner'} across:
                    <ul className="mt-1 ml-4 list-disc">
                      <li>Tasks</li>
                      <li>Subtasks (assignee & creator)</li>
                      <li>Task & subtask checklist items (assignee)</li>
                      {(tasksReplaceType === 'creator' || tasksReplaceType === 'both') && <li>Documents (creator)</li>}
                      <li>Document approvers</li>
                    </ul>
                  </div>
                )}

                {/* Old User Selection */}
                <div>
                  <label className="mb-2 block text-sm font-medium">Old User (Employee Who Left)</label>
                  <select
                    value={selectedOldUser}
                    onChange={(e) => setSelectedOldUser(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-slate-100"
                  >
                    <option value="">Select old user...</option>
                    {inactiveUsers.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name} ({user.email}) - {user.counts.assignedTasks + user.counts.subtaskAssignee} tasks/subtasks, {user.counts.pendingApprovals} approvals
                      </option>
                    ))}
                  </select>
                </div>

                {/* New User Selection */}
                <div>
                  <label className="mb-2 block text-sm font-medium">New User (Replacement)</label>
                  <select
                    value={selectedNewUser}
                    onChange={(e) => setSelectedNewUser(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-slate-100"
                  >
                    <option value="">Select new user...</option>
                    {allUsers
                      .filter((u) => u.active && u.id !== selectedOldUser)
                      .map((user) => (
                        <option key={user.id} value={user.id}>
                          {user.name} ({user.email}) - {user.role}
                        </option>
                      ))}
                  </select>
                </div>

                {/* Replace Button */}
                <button
                  onClick={handleReplaceUser}
                  disabled={!selectedOldUser || !selectedNewUser || replacing}
                  className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {replacing ? 'Transferring...' : replaceType === 'tasks' ? 'Transfer Ownership' : 'Replace Approver'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ApprovalManagement;









