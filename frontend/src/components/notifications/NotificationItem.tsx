import { formatDistanceToNow } from 'date-fns';
import { useEffect, useRef, useState } from 'react';
import { useNotificationStore, Notification } from '../../stores/notificationStore';

interface NotificationItemProps {
  notification: Notification;
  onClick: () => void;
  index?: number;
}

const NotificationItem = ({ notification, onClick, index = 0 }: NotificationItemProps) => {
  const { markAsRead, deleteNotification } = useNotificationStore();
  const [isVisible, setIsVisible] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const itemRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Stagger animation for list items
    const timer = setTimeout(() => {
      setIsVisible(true);
    }, index * 50);
    return () => clearTimeout(timer);
  }, [index]);

  const handleClick = async () => {
    if (!notification.read) {
      try {
        await markAsRead(notification.id);
      } catch (error) {
        console.error('Failed to mark as read:', error);
      }
    }
    onClick();
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDeleting(true);
    // Wait for animation before deleting
    setTimeout(async () => {
      try {
        await deleteNotification(notification.id);
      } catch (error) {
        console.error('Failed to delete notification:', error);
        setIsDeleting(false);
      }
    }, 300);
  };

  const getNotificationIcon = (type: string) => {
    const iconMap: Record<string, string> = {
      task_assigned: '📋',
      approval_required: '✅',
      task_completed: '✓',
      comment_added: '💬',
      document_submitted: '📄',
      task_forwarded: '➡️',
      permission_granted: '🔓',
      task_overdue: '⚠️',
      approval_approved: '✓',
      approval_rejected: '✗',
    };
    return iconMap[type] || '🔔';
  };

  const getNotificationColor = (type: string) => {
    if (type.includes('rejected') || type.includes('overdue')) {
      return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
    }
    if (type.includes('approved') || type.includes('completed')) {
      return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
    }
    if (type.includes('approval') || type.includes('required')) {
      return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400';
    }
    return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400';
  };

  return (
    <div
      ref={itemRef}
      onClick={handleClick}
      className={`group relative flex gap-3 px-4 py-3 transition-all duration-300 cursor-pointer ${
        isDeleting
          ? 'opacity-0 -translate-x-4 pointer-events-none'
          : isVisible
          ? 'opacity-100 translate-x-0'
          : 'opacity-0 translate-x-4'
      } ${
        notification.read
          ? 'bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700'
          : 'bg-indigo-50/50 hover:bg-indigo-100/50 dark:bg-indigo-900/10 dark:hover:bg-indigo-900/20'
      }`}
      style={{
        animationDelay: `${index * 50}ms`,
      }}
    >
      {/* Unread indicator */}
      {!notification.read && (
        <div className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-600 animate-pulse"></div>
      )}

      {/* Icon */}
      <div
        className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-lg transition-transform duration-200 group-hover:scale-110 ${getNotificationColor(
          notification.type
        )}`}
      >
        {getNotificationIcon(notification.type)}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p
          className={`text-sm ${
            notification.read
              ? 'font-normal text-slate-700 dark:text-slate-300'
              : 'font-semibold text-slate-900 dark:text-slate-100'
          }`}
        >
          {notification.title}
        </p>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
          {notification.message}
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
          {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
        </p>
      </div>

      {/* Delete button */}
      <button
        onClick={handleDelete}
        className="flex-shrink-0 opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-600 transition-all duration-200 hover:scale-110 hover:rotate-90"
        aria-label="Delete notification"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </button>
    </div>
  );
};

export default NotificationItem;

