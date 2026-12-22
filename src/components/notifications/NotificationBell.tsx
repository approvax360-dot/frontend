import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotificationStore } from '../../stores/notificationStore';
import { useEventStream } from '../../contexts/EventStreamContext';
import NotificationPanel from './NotificationPanel';

const NotificationBell = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [badgeBounce, setBadgeBounce] = useState(false);
  const [previousUnreadCount, setPreviousUnreadCount] = useState(0);
  const bellRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { unreadCount, fetchUnreadCount, fetchNotifications } = useNotificationStore();
  const { isConnected: sseConnected } = useEventStream();

  useEffect(() => {
    fetchUnreadCount();
    // Live events update the badge; poll only while the event stream is down.
    if (sseConnected) return;
    const interval = setInterval(() => {
      fetchUnreadCount();
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchUnreadCount, sseConnected]);

  // Animate badge when unread count increases
  useEffect(() => {
    if (unreadCount > previousUnreadCount && previousUnreadCount > 0) {
      setBadgeBounce(true);
      setTimeout(() => setBadgeBounce(false), 600);
    }
    setPreviousUnreadCount(unreadCount);
  }, [unreadCount, previousUnreadCount]);

  useEffect(() => {
    // Fetch full notifications when panel opens
    if (isOpen) {
      fetchNotifications();
    }
  }, [isOpen, fetchNotifications]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        bellRef.current &&
        panelRef.current &&
        !bellRef.current.contains(event.target as Node) &&
        !panelRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  return (
    <>
      <button
        ref={bellRef}
        onClick={() => setIsOpen(!isOpen)}
        className={`relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-all duration-200 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 ${
          isOpen ? 'bg-slate-100 dark:bg-slate-800' : ''
        }`}
        aria-label="Notifications"
      >
        <svg
          className={`h-6 w-6 transition-transform duration-200 ${
            isOpen ? 'rotate-12' : ''
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {unreadCount > 0 && (
          <>
            {/* Pulsing ring for unread notifications */}
            <span
              className={`absolute top-0 right-0 h-5 w-5 rounded-full bg-red-500 ${
                !isOpen ? 'animate-ping' : ''
              }`}
              style={{ opacity: 0.75 }}
            />
            <span
              className={`absolute top-0 right-0 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white shadow-lg transition-all duration-300 ${
                badgeBounce ? 'animate-bounce scale-110' : 'scale-100'
              }`}
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          </>
        )}
      </button>

      {isOpen && (
        <NotificationPanel
          ref={panelRef}
          onClose={() => setIsOpen(false)}
          navigate={navigate}
        />
      )}
    </>
  );
};

export default NotificationBell;

