import { forwardRef, useState } from 'react';
import { useNotificationStore, Notification } from '../../stores/notificationStore';
import NotificationItem from './NotificationItem';
import NotificationFilters from './NotificationFilters';

interface NotificationPanelProps {
  onClose: () => void;
  navigate: (path: string) => void;
}

const NotificationPanel = forwardRef<HTMLDivElement, NotificationPanelProps>(
  ({ onClose, navigate }, ref) => {
    const {
      notifications,
      unreadCount,
      loading,
      markAllAsRead,
      fetchNotifications,
    } = useNotificationStore();
    const [filter, setFilter] = useState<'all' | 'unread'>('all');

    const filteredNotifications = notifications.filter((n) => {
      if (filter === 'unread') return !n.read;
      return true;
    });

    const handleMarkAllAsRead = async () => {
      try {
        await markAllAsRead();
      } catch (error) {
        console.error('Failed to mark all as read:', error);
      }
    };

    const handleNotificationClick = (notification: Notification) => {
      if (notification.link) {
        navigate(notification.link);
        onClose();
      }
    };

    return (
      <div
        ref={ref}
        className="absolute right-0 top-full mt-2 w-96 rounded-lg border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800 z-50"
        style={{
          animation: 'fadeIn 0.3s ease-out forwards, slideDown 0.3s ease-out forwards',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Notifications
          </h3>
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllAsRead}
              className="text-sm font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 transition-all duration-200 hover:scale-105 active:scale-95"
            >
              Mark all read
            </button>
          )}
        </div>

        {/* Filters */}
        <NotificationFilters filter={filter} onFilterChange={setFilter} />

        {/* Notifications List */}
        <div className="max-h-96 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent shadow-lg"></div>
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <svg
                className="mx-auto h-12 w-12 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                />
              </svg>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-700">
              {filteredNotifications.map((notification, index) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onClick={() => handleNotificationClick(notification)}
                  index={index}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }
);

NotificationPanel.displayName = 'NotificationPanel';

export default NotificationPanel;

