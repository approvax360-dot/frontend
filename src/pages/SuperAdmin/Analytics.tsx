import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';

interface AnalyticsData {
  overview: {
    totalOrganizations: number;
    activeOrganizations: number;
    suspendedOrganizations: number;
    totalUsers: number;
    totalProjects: number;
    monthlyRevenue: number;
  };
  growth: {
    organizationsCreated: number;
    usersCreated: number;
    period: number;
  };
  distribution: {
    plans: Record<string, number>;
    status: {
      active: number;
      suspended: number;
      cancelled: number;
    };
  };
  trends: {
    organizations: Array<{ date: string; count: number }>;
    users: Array<{ date: string; count: number }>;
  };
}

const Analytics = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<string>('30d');

  useEffect(() => {
    if (!user?.isSuperAdmin) {
      navigate('/workspace');
      return;
    }

    fetchAnalytics();
  }, [user, navigate, period]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/super-admin/analytics?period=${period}`);
      setAnalytics(response.data);
    } catch (error: any) {
      console.error('Failed to fetch analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const SimpleBarChart = ({
    data,
    maxValue,
    color = 'cyan',
  }: {
    data: Array<{ label: string; value: number }>;
    maxValue: number;
    color?: string;
  }) => {
    const colorClasses = {
      cyan: 'bg-cyan-500',
      indigo: 'bg-indigo-500',
      emerald: 'bg-emerald-500',
      amber: 'bg-amber-500',
    };

    return (
      <div className="space-y-3">
        {data.map((item, index) => (
          <div key={index}>
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="text-slate-300">{item.label}</span>
              <span className="font-medium text-slate-100">{item.value}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-700">
              <div
                className={`h-full ${colorClasses[color as keyof typeof colorClasses]} transition-all`}
                style={{ width: `${(item.value / maxValue) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  };

  const SimpleLineChart = ({
    data,
    color = 'cyan',
  }: {
    data: Array<{ date: string; count: number }>;
    color?: string;
  }) => {
    if (data.length === 0) {
      return (
        <div className="flex h-32 items-center justify-center text-slate-500">
          No data available
        </div>
      );
    }

    const maxValue = Math.max(...data.map((d) => d.count), 1);
    const colorClasses = {
      cyan: 'stroke-cyan-500 fill-cyan-500/20',
      indigo: 'stroke-indigo-500 fill-indigo-500/20',
      emerald: 'stroke-emerald-500 fill-emerald-500/20',
    };

    // Simple line chart using SVG
    const points = data.map((d, i) => {
      const x = (i / (data.length - 1 || 1)) * 100;
      const y = 100 - (d.count / maxValue) * 80;
      return `${x},${y}`;
    }).join(' ');

    return (
      <div className="h-32 w-full">
        <svg viewBox="0 0 100 100" className="h-full w-full">
          <polyline
            points={points}
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            className={colorClasses[color as keyof typeof colorClasses]}
          />
          {data.map((d, i) => {
            const x = (i / (data.length - 1 || 1)) * 100;
            const y = 100 - (d.count / maxValue) * 80;
            return (
              <circle
                key={i}
                cx={x}
                cy={y}
                r="1.5"
                fill="currentColor"
                className={colorClasses[color as keyof typeof colorClasses].split(' ')[0]}
              />
            );
          })}
        </svg>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900">
        <div className="text-center">
          <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-cyan-500/60 border-t-transparent"></div>
          <p className="text-sm text-slate-400">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900">
        <div className="text-center">
          <p className="text-slate-400">Failed to load analytics</p>
        </div>
      </div>
    );
  }

  const planDistribution = Object.entries(analytics.distribution.plans).map(([plan, count]) => ({
    label: plan.charAt(0).toUpperCase() + plan.slice(1),
    value: count,
  }));

  const maxPlanCount = Math.max(...planDistribution.map((p) => p.value), 1);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-100">Analytics Dashboard</h1>
            <p className="mt-2 text-sm text-slate-400">
              Comprehensive insights into your SaaS platform
            </p>
          </div>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded-lg border border-slate-600 bg-slate-800/60 px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="1y">Last year</option>
          </select>
        </div>

        {/* Overview Stats */}
        <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4 backdrop-blur-sm">
            <p className="text-sm text-slate-400">Total Orgs</p>
            <p className="mt-2 text-2xl font-bold text-slate-100">
              {analytics.overview.totalOrganizations}
            </p>
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4 backdrop-blur-sm">
            <p className="text-sm text-slate-400">Active Orgs</p>
            <p className="mt-2 text-2xl font-bold text-emerald-400">
              {analytics.overview.activeOrganizations}
            </p>
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4 backdrop-blur-sm">
            <p className="text-sm text-slate-400">Total Users</p>
            <p className="mt-2 text-2xl font-bold text-cyan-400">
              {analytics.overview.totalUsers}
            </p>
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4 backdrop-blur-sm">
            <p className="text-sm text-slate-400">Total Projects</p>
            <p className="mt-2 text-2xl font-bold text-indigo-400">
              {analytics.overview.totalProjects}
            </p>
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4 backdrop-blur-sm">
            <p className="text-sm text-slate-400">Monthly Revenue</p>
            <p className="mt-2 text-2xl font-bold text-amber-400">
              ₹{analytics.overview.monthlyRevenue.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4 backdrop-blur-sm">
            <p className="text-sm text-slate-400">New Users</p>
            <p className="mt-2 text-2xl font-bold text-slate-100">
              +{analytics.growth.usersCreated}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Last {analytics.growth.period} days
            </p>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Plan Distribution */}
          <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-6 backdrop-blur-sm">
            <h2 className="mb-4 text-lg font-semibold text-slate-100">Plan Distribution</h2>
            <SimpleBarChart data={planDistribution} maxValue={maxPlanCount} color="indigo" />
          </div>

          {/* Status Distribution */}
          <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-6 backdrop-blur-sm">
            <h2 className="mb-4 text-lg font-semibold text-slate-100">Status Distribution</h2>
            <SimpleBarChart
              data={[
                { label: 'Active', value: analytics.distribution.status.active },
                { label: 'Suspended', value: analytics.distribution.status.suspended },
                { label: 'Cancelled', value: analytics.distribution.status.cancelled },
              ]}
              maxValue={analytics.overview.totalOrganizations}
              color="emerald"
            />
          </div>

          {/* Organization Growth Trend */}
          <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-6 backdrop-blur-sm">
            <h2 className="mb-4 text-lg font-semibold text-slate-100">Organization Growth</h2>
            <SimpleLineChart data={analytics.trends.organizations} color="cyan" />
            <div className="mt-4 text-center text-sm text-slate-400">
              {analytics.growth.organizationsCreated} new organizations in last {analytics.growth.period} days
            </div>
          </div>

          {/* User Growth Trend */}
          <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-6 backdrop-blur-sm">
            <h2 className="mb-4 text-lg font-semibold text-slate-100">User Growth</h2>
            <SimpleLineChart data={analytics.trends.users} color="indigo" />
            <div className="mt-4 text-center text-sm text-slate-400">
              {analytics.growth.usersCreated} new users in last {analytics.growth.period} days
            </div>
          </div>
        </div>

        {/* Growth Metrics */}
        <div className="mt-6 rounded-xl border border-slate-700 bg-slate-800/60 p-6 backdrop-blur-sm">
          <h2 className="mb-4 text-lg font-semibold text-slate-100">Growth Metrics</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4">
              <p className="text-sm text-slate-400">Organizations Created</p>
              <p className="mt-2 text-2xl font-bold text-cyan-400">
                +{analytics.growth.organizationsCreated}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Last {analytics.growth.period} days
              </p>
            </div>
            <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4">
              <p className="text-sm text-slate-400">Users Created</p>
              <p className="mt-2 text-2xl font-bold text-indigo-400">
                +{analytics.growth.usersCreated}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Last {analytics.growth.period} days
              </p>
            </div>
            <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4">
              <p className="text-sm text-slate-400">Average Daily Growth</p>
              <p className="mt-2 text-2xl font-bold text-emerald-400">
                +{Math.round(analytics.growth.usersCreated / analytics.growth.period)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Users per day</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Analytics;

