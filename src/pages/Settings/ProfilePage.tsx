import { useEffect, useState } from 'react';
import { useQueryClient } from 'react-query';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import CalendarSyncControl from '../../components/calendar/CalendarSyncControl';
import { useCalendarSyncQuery } from '../../hooks/useCalendarSync';
import type { User } from '../../types';

type TaskOrder = 'default' | 'oldest';

/** Per-user task list order; saved on the server for this user only. */
const TaskOrderSetting = () => {
  const queryClient = useQueryClient();
  const [order, setOrder] = useState<TaskOrder | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    api
      .get<{ order: TaskOrder }>('/settings/preferences')
      .then(({ data }) => setOrder(data.order === 'oldest' ? 'oldest' : 'default'))
      .catch(() => setOrder('default'));
  }, []);

  const save = async (next: TaskOrder) => {
    const previous = order;
    setOrder(next);
    setSaving(true);
    setMessage('');
    try {
      await api.put('/settings/preferences', { order: next, listOrder: next });
      queryClient.setQueryData(['task-list-order'], next);
      queryClient.setQueryData(['list-sort-default'], next);
      queryClient.invalidateQueries(['tasks']);
      queryClient.invalidateQueries(['task-summary']);
      setMessage(next === 'oldest' ? 'Lists now show oldest first.' : 'Lists now show newest first.');
    } catch {
      setOrder(previous);
      setMessage('Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const options: { value: TaskOrder; label: string; hint: string }[] = [
    { value: 'default', label: 'Newest first', hint: 'Most recently created records at the top' },
    { value: 'oldest', label: 'Oldest first', hint: 'Earliest created records at the top' },
  ];

  return (
    <div className="mb-6 border-t border-slate-200 pt-6 dark:border-slate-700">
      <h2 className="mb-1 text-lg font-semibold text-slate-900 dark:text-slate-100">Default list order</h2>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">Applies to every list of records on your account. Each tab can still change its own order. The same control is on Preferences.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm transition ${
              order === o.value
                ? 'border-indigo-500 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-950/40'
                : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900/40'
            }`}
          >
            <input
              type="radio"
              name="task-order"
              className="mt-0.5"
              checked={order === o.value}
              disabled={order === null || saving}
              onChange={() => void save(o.value)}
            />
            <span>
              <span className="block font-medium text-slate-900 dark:text-slate-100">{o.label}</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">{o.hint}</span>
            </span>
          </label>
        ))}
      </div>
      {message && <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{message}</p>}
    </div>
  );
};

const ProfilePage = () => {
  const { user, applySession } = useAuth();
  const { data: syncStatus } = useCalendarSyncQuery();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    // Validation
    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('All fields are required');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match');
      return;
    }

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters');
      return;
    }

    if (currentPassword === newPassword) {
      setError('New password must be different from current password');
      return;
    }

    try {
      setIsLoading(true);
      const { data } = await api.post<{
        message?: string;
        token?: string;
        user?: User;
      }>('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      if (data?.token && data?.user) {
        applySession(data.token, data.user);
      }
      setSuccess(
        data?.token
          ? 'Password updated. This device stays signed in; your other sessions were signed out.'
          : 'Password updated successfully!'
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to update password');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Profile Settings
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Update your account password
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 p-6">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            User Information
          </h2>
          <div className="mt-4 space-y-2">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Name</p>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {user?.name || 'N/A'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Email</p>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {user?.email || 'N/A'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Role</p>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100 capitalize">
                {user?.role || 'N/A'}
              </p>
            </div>
          </div>
        </div>

        {syncStatus?.configured && (
          <div className="mt-6 border-t border-slate-200 pt-6 dark:border-slate-700">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">
              Google Calendar
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
              Two-way sync keeps your ApprovaX meetings in a dedicated Google calendar. RSVP and
              workflows stay in ApprovaX.
            </p>
            <CalendarSyncControl />
          </div>
        )}

        <TaskOrderSetting />

        <div className="border-t border-slate-200 pt-6 dark:border-slate-700">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Change Password
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800 dark:bg-rose-900/20 dark:border-rose-800 dark:text-rose-300">
                {error}
              </div>
            )}
            {success && (
              <div className="rounded-lg bg-green-50 border border-green-200 p-3 text-sm text-green-800 dark:bg-green-900/20 dark:border-green-800 dark:text-green-300">
                {success}
              </div>
            )}

            <div>
              <label
                htmlFor="currentPassword"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Current Password
              </label>
              <input
                type="password"
                id="currentPassword"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-400"
                required
              />
            </div>

            <div>
              <label
                htmlFor="newPassword"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                New Password
              </label>
              <input
                type="password"
                id="newPassword"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-400"
                required
                minLength={6}
              />
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Confirm New Password
              </label>
              <input
                type="password"
                id="confirmPassword"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-400"
                required
                minLength={6}
              />
            </div>

            <div className="flex justify-end pt-4">
              <button
                type="submit"
                disabled={isLoading}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;

