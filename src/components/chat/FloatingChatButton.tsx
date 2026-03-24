import { useEffect, useState } from 'react';
import { useChatStore } from '../../stores/chatStore';

const FloatingChatButton = () => {
  const { totalUnreadCount, isPanelOpen, setPanelOpen, fetchConversations } = useChatStore();
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    // Fetch conversations on mount
    fetchConversations();
    
    // Poll for updates every 30 seconds
    const interval = setInterval(() => {
      fetchConversations();
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchConversations]);

  // Fetch conversations when panel opens
  useEffect(() => {
    if (isPanelOpen) {
      fetchConversations();
    }
  }, [isPanelOpen, fetchConversations]);

  // Pulse animation when unread count increases
  useEffect(() => {
    if (totalUnreadCount > 0) {
      setPulse(true);
      const timer = setTimeout(() => setPulse(false), 600);
      return () => clearTimeout(timer);
    }
  }, [totalUnreadCount]);

  return (
    <button
      onClick={() => setPanelOpen(!isPanelOpen)}
      className={`fixed bottom-6 right-6 z-[9997] flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-indigo-600 text-white shadow-2xl shadow-cyan-500/50 transition-all duration-300 hover:scale-110 hover:shadow-cyan-500/70 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:ring-offset-2 focus:ring-offset-slate-900 ${
        pulse ? 'animate-pulse' : ''
      }`}
      aria-label="Open chat"
    >
      {/* Chat Icon */}
      <svg
        className="h-6 w-6"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
        />
      </svg>

      {/* Unread Badge */}
      {totalUnreadCount > 0 && (
        <>
          {/* Pulsing ring */}
          <span
            className={`absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 ${
              !isPanelOpen ? 'animate-ping' : ''
            }`}
            style={{ opacity: 0.75 }}
          />
          {/* Badge */}
          <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white shadow-lg">
            {totalUnreadCount > 99 ? '99+' : totalUnreadCount}
          </span>
        </>
      )}
    </button>
  );
};

export default FloatingChatButton;

