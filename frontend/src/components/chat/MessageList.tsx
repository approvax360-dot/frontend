import { useEffect, useRef } from 'react';
import { useChatStore } from '../../stores/chatStore';
import { useAuth } from '../../contexts/AuthContext';
import MessageBubble from './MessageBubble';
import TypingIndicator from './TypingIndicator';

const MessageList = () => {
  const { activeConversationId, messages, typingUsers, markAsRead, conversations } = useChatStore();
  const { user } = useAuth();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  
  const activeConversation = conversations.find((c) => c.id === activeConversationId);
  const isGroupChat = activeConversation?.type === 'group';

  // Get messages and deduplicate by ID to prevent duplicate keys
  const rawMessages = activeConversationId ? messages[activeConversationId] || [] : [];
  const conversationMessages = rawMessages.filter((msg, index, self) => 
    index === self.findIndex((m) => m.id === msg.id)
  );
  const typingUserIds = activeConversationId ? typingUsers[activeConversationId] || [] : [];

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversationMessages, typingUserIds]);

  // Mark messages as read when viewing
  useEffect(() => {
    if (activeConversationId && conversationMessages.length > 0 && user) {
      const unreadMessages = conversationMessages.filter(
        (msg) => msg.senderId !== user.id && !msg.readBy?.some((r) => r.userId === user.id)
      );

      // Mark oldest unread message as read (triggers cascade)
      if (unreadMessages.length > 0) {
        const oldestUnread = unreadMessages[0];
        markAsRead(oldestUnread.id);
      }
    }
  }, [activeConversationId, conversationMessages, user, markAsRead]);

  // Group messages by date
  const groupedMessages = conversationMessages.reduce((groups: any, message) => {
    const date = new Date(message.createdAt).toDateString();
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(message);
    return groups;
  }, {});

  if (!activeConversationId) {
    return null; // Don't show empty state here - sidebar handles it
  }
  
  if (conversationMessages.length === 0) {
    // Get participant name for better UX
    const otherParticipant = activeConversation?.participants.find(p => p.id !== user?.id);
    const name = otherParticipant?.name || activeConversation?.name || "them";

    return (
      <div className="flex flex-1 items-center justify-center p-8 text-center">
        <div className="max-w-sm">
          <div className="mb-4 mx-auto h-16 w-16 rounded-full bg-slate-800 flex items-center justify-center">
            <svg className="h-8 w-8 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          </div>
          <h3 className="text-base font-semibold text-slate-200 mb-2">
            No messages yet
          </h3>
          <p className="text-sm text-slate-400">
            Start the conversation with <span className="text-cyan-400 font-medium">{name}</span> by sending a message.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div ref={listRef} className="flex-1 overflow-y-auto p-4 space-y-4">
      {Object.entries(groupedMessages).map(([date, dateMessages]: [string, any]) => (
        <div key={date}>
          {/* Date separator */}
          <div className="flex items-center justify-center my-4">
            <div className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-400">
              {new Date(date).toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </div>
          </div>

          {/* Messages for this date */}
          <div className="space-y-2">
            {dateMessages.map((message: any, index: number) => {
              const prevMessage = index > 0 ? dateMessages[index - 1] : null;
              const showAvatar =
                message.type !== 'system' &&
                (!prevMessage ||
                  prevMessage.senderId !== message.senderId ||
                  new Date(message.createdAt).getTime() - new Date(prevMessage.createdAt).getTime() > 300000); // 5 minutes

              return (
                <MessageBubble
                  key={message.id}
                  message={message}
                  showAvatar={showAvatar}
                  isOwn={message.senderId === user?.id}
                  isGroupChat={isGroupChat}
                />
              );
            })}
          </div>
        </div>
      ))}

      {/* Typing indicator */}
      {typingUserIds.length > 0 && <TypingIndicator userIds={typingUserIds} />}

      {/* Scroll anchor */}
      <div ref={messagesEndRef} />
    </div>
  );
};

export default MessageList;

