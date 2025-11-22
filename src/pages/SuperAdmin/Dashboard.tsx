import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import type { Organization } from '../../types/organization';

interface DashboardStats {
  totalOrganizations: number;
  activeOrganizations: number;
  suspendedOrganizations: number;
  totalUsers: number;
  totalProjects: number;
  recentActivity: Array<{
    id: string;
    action: string;
    organization: string;
    timestamp: string;
  }>;
}

const StatCard = ({
  title,
  value,
  icon,
  color = 'cyan',
  onClick,
}: {
  title: string;
  value: number | string;
  icon: string;
  color?: 'cyan' | 'indigo' | 'emerald' | 'amber';
  onClick?: () => void;
}) => {
  const colorClasses = {
    cyan: 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400',
    indigo: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
    emerald: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
    amber: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
  };

  return (
    <div
      onClick={onClick}
      className={`group relative overflow-hidden rounded-xl border bg-slate-800/60 p-6 backdrop-blur-sm transition-all duration-300 hover:border-${color}-500/40 hover:bg-slate-800/80 hover:shadow-lg hover:shadow-${color}-900/20 ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-slate-400">{title}</p>
          <p className="mt-2 text-3xl font-bold text-slate-100">{value}</p>
        </div>
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-lg border ${colorClasses[color]}`}
        >
          <span className="text-2xl">{icon}</span>
        </div>
      </div>
      {onClick && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/50 opacity-0 transition-opacity group-hover:opacity-100">
          <span className="text-sm font-medium text-cyan-400">View Details →</span>
        </div>
      )}
    </div>
  );
};

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [organizations, setOrganizations] = useState<Organization[]>([]);

  useEffect(() => {
    if (!user?.isSuperAdmin) {
      navigate('/workspace');
      return;
    }

    fetchDashboardData();
  }, [user, navigate]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [orgsResponse] = await Promise.all([
        api.get('/super-admin/organizations?limit=100'),
      ]);

      const orgs = orgsResponse.data.organizations;
      setOrganizations(orgs);

      // Calculate stats
      const totalOrgs = orgs.length;
      const activeOrgs = orgs.filter((o: Organization) => o.status === 'active').length;
      const suspendedOrgs = orgs.filter((o: Organization) => o.status === 'suspended').length;
      const totalUsers = orgs.reduce((sum: number, o: Organization) => sum + (o._count?.users || 0), 0);
      const totalProjects = orgs.reduce((sum: number, o: Organization) => sum + (o._count?.projects || 0), 0);

      setStats({
        totalOrganizations: totalOrgs,
        activeOrganizations: activeOrgs,
        suspendedOrganizations: suspendedOrgs,
        totalUsers,
        totalProjects,
        recentActivity: [],
      });
    } catch (error: any) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900">
        <div className="text-center">
          <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-cyan-500/60 border-t-transparent"></div>
          <p className="text-sm text-slate-400">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-slate-100">Super Admin Dashboard</h1>
          <p className="mt-2 text-sm text-slate-400">
            Manage organizations, subscriptions, and system-wide settings
          </p>
        </div>

        {/* Stats Grid */}
        <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Organizations"
            value={stats?.totalOrganizations || 0}
            icon="🏢"
            color="cyan"
            onClick={() => navigate('/super-admin/organizations')}
          />
          <StatCard
            title="Active Organizations"
            value={stats?.activeOrganizations || 0}
            icon="✅"
            color="emerald"
          />
          <StatCard
            title="Suspended"
            value={stats?.suspendedOrganizations || 0}
            icon="⏸️"
            color="amber"
          />
          <StatCard
            title="Total Users"
            value={stats?.totalUsers || 0}
            icon="👥"
            color="indigo"
          />
        </div>

        {/* Quick Actions */}
        <div className="mb-8 rounded-xl border border-slate-700 bg-slate-800/60 p-6 backdrop-blur-sm">
          <h2 className="mb-4 text-lg font-semibold text-slate-100">Quick Actions</h2>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => navigate('/super-admin/organizations')}
              className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20"
            >
              View All Organizations
            </button>
            <button
              onClick={() => navigate('/super-admin/analytics')}
              className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-4 py-2 text-sm font-medium text-indigo-400 transition-all hover:border-indigo-500/50 hover:bg-indigo-500/20"
            >
              📊 View Analytics
            </button>
            <button
              onClick={() => navigate('/super-admin/subscription-plans')}
              className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-400 transition-all hover:border-amber-500/50 hover:bg-amber-500/20"
            >
              💳 Manage Plans
            </button>
            <button
              onClick={() => navigate('/super-admin/approval-templates')}
              className="rounded-lg border border-purple-500/30 bg-purple-500/10 px-4 py-2 text-sm font-medium text-purple-400 transition-all hover:border-purple-500/50 hover:bg-purple-500/20"
            >
              📋 Approval Templates
            </button>
            <button
              onClick={() => navigate('/super-admin/organizations?action=create')}
              className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm font-medium text-emerald-400 transition-all hover:border-emerald-500/50 hover:bg-emerald-500/20"
            >
              + Create Organization
            </button>
          </div>
        </div>

        {/* Recent Organizations */}
        <div className="rounded-xl border border-slate-700 bg-slate-800/60 backdrop-blur-sm">
          <div className="border-b border-slate-700 px-6 py-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-100">Recent Organizations</h2>
              <button
                onClick={() => navigate('/super-admin/organizations')}
                className="text-sm text-cyan-400 hover:text-cyan-300"
              >
                View All →
              </button>
            </div>
          </div>
          <div className="divide-y divide-slate-700">
            {organizations.slice(0, 5).map((org) => (
              <div
                key={org.id}
                onClick={() => navigate(`/super-admin/organizations/${org.id}`)}
                className="cursor-pointer px-6 py-4 transition-colors hover:bg-slate-800/80"
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h3 className="font-medium text-slate-100">{org.name}</h3>
                    <p className="mt-1 text-sm text-slate-400">
                      {org._count?.users || 0} users • {org._count?.projects || 0} projects • {org.plan} plan
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        org.status === 'active'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : org.status === 'suspended'
                          ? 'bg-amber-500/20 text-amber-400'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {org.status}
                    </span>
                    <svg
                      className="h-5 w-5 text-slate-400"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            ))}
            {organizations.length === 0 && (
              <div className="px-6 py-12 text-center">
                <p className="text-slate-400">No organizations found</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;

