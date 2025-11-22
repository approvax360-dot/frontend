import { useState, useRef, useEffect } from 'react';
import { useChatStore } from '../../stores/chatStore';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';

const MessageInput = () => {
  const { activeConversationId, sendMessage } = useChatStore();
  const { user } = useAuth();
  const { socket, isConnected } = useSocket();
  const [content, setContent] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [content]);

  // Handle typing indicator
  useEffect(() => {
    if (!socket || !isConnected || !activeConversationId || !user) return;

    if (content.trim() && !isTyping) {
      setIsTyping(true);
      socket.emit('typing_start', {
        conversationId: activeConversationId,
        userId: user.id,
        userName: user.name,
      });
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set new timeout to stop typing
    typingTimeoutRef.current = setTimeout(() => {
      if (isTyping) {
        setIsTyping(false);
        socket.emit('typing_stop', {
          conversationId: activeConversationId,
          userId: user.id,
        });
      }
    }, 1000);

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [content, socket, isConnected, activeConversationId, user, isTyping]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !activeConversationId) return;

    const messageContent = content.trim();
    setContent('');

    // Stop typing
    if (socket && isConnected && user) {
      setIsTyping(false);
      socket.emit('typing_stop', {
        conversationId: activeConversationId,
        userId: user.id,
      });
    }

    try {
      await sendMessage(activeConversationId, messageContent);
    } catch (error) {
      console.error('Failed to send message:', error);
      // Restore content on error
      setContent(messageContent);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  if (!activeConversationId) return null;

  return (
    <div className="border-t border-slate-700/50 bg-slate-800/50 p-4">
      <form onSubmit={handleSubmit} className="flex items-end gap-2">
        <div className="flex-1 rounded-lg border border-slate-600 bg-slate-900/50 focus-within:border-cyan-500 focus-within:ring-1 focus-within:ring-cyan-500">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            rows={1}
            className="w-full resize-none border-0 bg-transparent px-4 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
            style={{ maxHeight: '120px' }}
          />
        </div>
        <button
          type="submit"
          disabled={!content.trim()}
          className="rounded-lg bg-cyan-600 px-4 py-2 text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </form>
    </div>
  );
};

export default MessageInput;

