import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import StatCard from '../components/dashboard/StatCard';
import OverdueTasksWidget from '../components/dashboard/OverdueTasksWidget';
import UnassignedTasksWidget from '../components/dashboard/UnassignedTasksWidget';
import ApprovalQueueWidget from '../components/dashboard/ApprovalQueueWidget';
import RecentActivityFeed from '../components/dashboard/RecentActivityFeed';

interface DashboardData {
  metrics: {
    totalTasks: number;
    overdueTasks: number;
    pendingApprovals: number;
    completedTasks: {
      today: number;
      week: number;
      month: number;
    };
    activeTasks: number;
    rejectedTasks: number;
  };
  recentActivity: {
    tasks: any[];
    approvals: any[];
    comments: any[];
  };
  overdueTasks: any[];
  approvalQueue: {
    total: number;
    urgent: number;
    items: any[];
  };
  performance: {
    completionRate: number;
    avgApprovalTime: number;
    userActivity: {
      activeUsers: number;
      tasksCreated: number;
      tasksCompleted: number;
    };
    topDepartments: any[];
  };
}

const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/dashboard/admin');
      setData(response.data);
      setLastRefresh(new Date());
    } catch (err: any) {
      console.error('Failed to fetch dashboard:', err);
      setError(err.response?.data?.error || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role !== 'admin') {
      navigate('/dashboard');
      return;
    }
    fetchDashboard();
  }, [user, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 text-slate-100">
        <div className="flex h-screen items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
            <p className="text-slate-400">Loading dashboard...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-900 text-slate-100">
        <div className="flex h-screen items-center justify-center">
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-center">
            <p className="text-red-400">{error}</p>
            <button
              onClick={fetchDashboard}
              className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      {/* Header */}
      <div className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-slate-100">Admin Dashboard</h1>
              <p className="mt-1 text-sm text-slate-400">
                Welcome back, {user?.name || 'Admin'} • Last updated:{' '}
                {lastRefresh.toLocaleTimeString()}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={fetchDashboard}
                className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-700"
              >
                <svg
                  className="mr-2 inline h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                Refresh
              </button>
              <button
                onClick={() => navigate('/tasks/create')}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
              >
                + Create Task
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Key Metrics Cards */}
        <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <StatCard
            title="Total Tasks"
            value={data.metrics.totalTasks}
            icon={
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            }
            color="blue"
            subText="All time"
            href="/tasks"
          />
          <StatCard
            title="Overdue Tasks"
            value={data.metrics.overdueTasks}
            icon={
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            }
            color="red"
            subText="Needs attention"
            onClick={() => navigate('/tasks?filter=overdue')}
          />
          <StatCard
            title="Unassigned Tasks"
            value={data.metrics.unassignedTasks || 0}
            icon={
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
                />
              </svg>
            }
            color="purple"
            subText="Need assignment"
            onClick={() => navigate('/tasks?assignee=unassigned')}
          />
          <StatCard
            title="Pending Approvals"
            value={data.metrics.pendingApprovals}
            icon={
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            }
            color="amber"
            subText="Awaiting action"
            href="/approval-bucket"
          />
          <StatCard
            title="Completed Tasks"
            value={data.metrics.completedTasks.week}
            icon={
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            }
            color="green"
            subText="This week"
            onClick={() => navigate('/tasks?status=completed')}
          />
          <StatCard
            title="Active Tasks"
            value={data.metrics.activeTasks}
            icon={
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            }
            color="indigo"
            subText="In progress"
            onClick={() => navigate('/tasks?status=in_progress')}
          />
          <StatCard
            title="Rejected Tasks"
            value={data.metrics.rejectedTasks}
            icon={
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            }
            color="rose"
            subText="This month"
            onClick={() => navigate('/tasks?status=rejected')}
          />
        </div>

        {/* Performance Metrics */}
        <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-6 backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-400">Completion Rate</p>
                <p className="mt-2 text-3xl font-bold text-slate-100">
                  {data.performance.completionRate}%
                </p>
              </div>
              <div className="rounded-lg bg-emerald-500/20 p-3">
                <svg className="h-6 w-6 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-700">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${data.performance.completionRate}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-6 backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-400">Avg Approval Time</p>
                <p className="mt-2 text-3xl font-bold text-slate-100">
                  {data.performance.avgApprovalTime}h
                </p>
                <p className="mt-1 text-xs text-slate-500">Target: &lt; 24h</p>
              </div>
              <div className="rounded-lg bg-amber-500/20 p-3">
                <svg className="h-6 w-6 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-6 backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-400">User Activity</p>
                <p className="mt-2 text-xl font-bold text-slate-100">
                  {data.performance.userActivity.activeUsers} active
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {data.performance.userActivity.tasksCreated} created,{' '}
                  {data.performance.userActivity.tasksCompleted} completed today
                </p>
              </div>
              <div className="rounded-lg bg-indigo-500/20 p-3">
                <svg className="h-6 w-6 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left Column - Recent Activity */}
          <div className="lg:col-span-2">
            <RecentActivityFeed
              tasks={data.recentActivity.tasks}
              approvals={data.recentActivity.approvals}
              comments={data.recentActivity.comments}
            />
          </div>

          {/* Right Column - Widgets */}
          <div className="space-y-6">
            <UnassignedTasksWidget
              tasks={data.unassignedTasks || []}
              onViewAll={() => navigate('/tasks?assignee=unassigned')}
            />
            <OverdueTasksWidget
              tasks={data.overdueTasks}
              onViewAll={() => navigate('/tasks?filter=overdue')}
            />
            <ApprovalQueueWidget
              total={data.approvalQueue.total}
              urgent={data.approvalQueue.urgent}
              items={data.approvalQueue.items}
              onViewAll={() => navigate('/approval-bucket')}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;

