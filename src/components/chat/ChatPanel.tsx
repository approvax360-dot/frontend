import { useEffect, useRef } from 'react';
import { useChatStore } from '../../stores/chatStore';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import ChatSidebar from './ChatSidebar';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import ChatHeader from './ChatHeader';

const ChatPanel = () => {
  const { isPanelOpen, setPanelOpen, activeConversationId, selectConversation } = useChatStore();
  const { user } = useAuth();
  const { socket, isConnected } = useSocket();
  const panelRef = useRef<HTMLDivElement>(null);

  // Join conversation room when active conversation changes and fetch messages
  useEffect(() => {
    if (socket && isConnected && activeConversationId && user) {
      socket.emit('join_conversation', {
        conversationId: activeConversationId,
        userId: user.id,
      });

      // Always fetch messages when joining a conversation to ensure history loads
      const { fetchMessages } = useChatStore.getState();
      fetchMessages(activeConversationId);

      return () => {
        socket.emit('leave_conversation', {
          conversationId: activeConversationId,
          userId: user.id,
        });
      };
    }
  }, [socket, isConnected, activeConversationId, user]);

  // Listen for new messages
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleNewMessage = (data: { message: any; conversationId: string }) => {
      const { addMessage } = useChatStore.getState();
      addMessage(data.message, user?.id);
    };

    const handleMessageRead = (data: { messageId: string; userId: string; readAt: string }) => {
      const { updateMessageRead } = useChatStore.getState();
      updateMessageRead(data.messageId, data.userId, data.readAt);
    };

    const handleTyping = (data: { conversationId: string; userId: string; userName?: string; isTyping: boolean }) => {
      const { updateTyping } = useChatStore.getState();
      if (data.conversationId === activeConversationId) {
        updateTyping(data.conversationId, data.userId, data.isTyping);
      }
    };

    socket.on('new_message', handleNewMessage);
    socket.on('message_read', handleMessageRead);
    socket.on('typing', handleTyping);

    return () => {
      socket.off('new_message', handleNewMessage);
      socket.off('message_read', handleMessageRead);
      socket.off('typing', handleTyping);
    };
  }, [socket, isConnected, activeConversationId]);

  if (!isPanelOpen) return null;

  return (
    <>
      {/* Backdrop - z-[9998] above page content (TasksTableView bar is z-50) */}
      <div
        className="fixed inset-0 z-[9998] bg-black/50 backdrop-blur-sm"
        onClick={() => setPanelOpen(false)}
      />

      {/* Chat Panel - z-[9999] above backdrop */}
      <div
        ref={panelRef}
        className="fixed inset-x-0 bottom-0 z-[9999] flex h-[78vh] w-full flex-col overflow-hidden rounded-t-2xl border border-cyan-500/30 bg-slate-900/95 shadow-2xl shadow-cyan-900/20 backdrop-blur-xl transition-all duration-300 md:inset-auto md:left-1/2 md:top-1/2 md:h-[82vh] md:w-[min(1200px,96vw)] md:max-w-[1200px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-full w-full flex-col md:flex-row">
          {/* Sidebar - Hidden on mobile when conversation is selected */}
          <div className={`${activeConversationId ? 'hidden md:flex' : 'flex'} h-full flex-col`}>
            <ChatSidebar />
          </div>

          {/* Main Chat Area - Only show when conversation is selected, otherwise show sidebar only */}
          {activeConversationId ? (
            <div className="flex h-full min-w-0 flex-1 flex-col">
              <ChatHeader />
              <MessageList />
              <MessageInput />
            </div>
          ) : (
            // Only show empty state on desktop when sidebar is hidden, or on mobile
            <div className="hidden md:flex flex-1 items-center justify-center p-8 text-center">
              <div className="max-w-sm">
                <div className="mb-4 mx-auto h-20 w-20 rounded-full bg-slate-800 flex items-center justify-center">
                  <svg
                    className="h-10 w-10 text-slate-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                    />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-slate-200 mb-2">
                  Select a conversation
                </h3>
                <p className="text-sm text-slate-400 mb-4">
                  Choose a conversation from the sidebar to start chatting
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default ChatPanel;

