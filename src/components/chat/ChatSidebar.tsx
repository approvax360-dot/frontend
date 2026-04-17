import { useState, useEffect } from 'react';
import { useChatStore } from '../../stores/chatStore';
import { useAuth } from '../../contexts/AuthContext';
import { formatDistanceToNow } from 'date-fns';
import api from '../../services/api';

const ChatSidebar = () => {
  const {
    conversations,
    activeConversationId,
    selectConversation,
    totalUnreadCount,
    createConversation,
    fetchConversations,
  } = useChatStore();
  const { user } = useAuth();
  const [showNewChat, setShowNewChat] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const filteredConversations = conversations.filter((conv) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      conv.name?.toLowerCase().includes(query) ||
      conv.participants.some((p) => p.name.toLowerCase().includes(query) || p.email.toLowerCase().includes(query)) ||
      conv.lastMessage?.content.toLowerCase().includes(query)
    );
  });

  const getConversationName = (conv: any) => {
    if (conv.type === 'group') return conv.name || 'Group Chat';
    
    // Find the other participant (not the current user)
    let otherParticipant = conv.participants.find((p: any) => {
      // Try both id formats
      return p.id !== user?.id && p.userId !== user?.id;
    });
    
    // If not found with strict check, try simple id check
    if (!otherParticipant) {
      otherParticipant = conv.participants.find((p: any) => p.id !== user?.id);
    }
    
    // If still not found and we have participants, use the first one
    if (!otherParticipant && conv.participants.length > 0) {
      // If only one participant, it might be the other user
      if (conv.participants.length === 1) {
        otherParticipant = conv.participants[0];
      } else {
        // Multiple participants - find one that's not current user by any means
        otherParticipant = conv.participants.find((p: any) => {
          const pId = p.id || p.userId || p.user?.id;
          return pId && pId !== user?.id;
        }) || conv.participants[0];
      }
    }
    
    if (!otherParticipant) {
      return 'Unknown User';
    }
    
    // Try multiple ways to get the name
    return otherParticipant.name || 
           otherParticipant.user?.name ||
           otherParticipant.email?.split('@')[0] ||
           'Unknown User';
  };

  const getConversationAvatar = (conv: any) => {
    if (conv.avatar) return conv.avatar;
    if (conv.type === 'group') {
      return null; // Use default group icon
    }
    
    // Find the other participant using the same logic as getConversationName
    let otherParticipant = conv.participants.find((p: any) => {
      return p.id !== user?.id && p.userId !== user?.id;
    });
    
    if (!otherParticipant) {
      otherParticipant = conv.participants.find((p: any) => p.id !== user?.id);
    }
    
    if (!otherParticipant && conv.participants.length > 0) {
      if (conv.participants.length === 1) {
        otherParticipant = conv.participants[0];
      } else {
        otherParticipant = conv.participants.find((p: any) => {
          const pId = p.id || p.userId || p.user?.id;
          return pId && pId !== user?.id;
        }) || conv.participants[0];
      }
    }
    
    if (otherParticipant) {
      const name = otherParticipant.name || 
                   otherParticipant.user?.name || 
                   otherParticipant.email?.split('@')[0];
      if (name) {
        const initials = name
          .split(' ')
          .map((n: string) => n[0])
          .join('')
          .toUpperCase()
          .slice(0, 2);
        return initials;
      }
    }
    return '?';
  };

  const handleSearchUsers = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const response = await api.get(`/chat/users/search?q=${encodeURIComponent(query)}`);
      setSearchResults(response.data || []);
    } catch (error) {
      console.error('Failed to search users:', error);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleStartConversation = async (targetUserId: string) => {
    try {
      const conversation = await createConversation('direct', [targetUserId]);
      
      // Select immediately
      selectConversation(conversation.id);
      
      // Wait for fetch to ensure list is updated before clearing state
      await fetchConversations();
      
      setShowNewChat(false);
      setUserSearchQuery('');
      setSearchResults([]);
    } catch (error) {
      console.error('Failed to create conversation:', error);
    }
  };

  useEffect(() => {
    if (showNewChat && userSearchQuery) {
      const timeoutId = setTimeout(() => {
        handleSearchUsers(userSearchQuery);
      }, 300);
      return () => clearTimeout(timeoutId);
    }
  }, [userSearchQuery, showNewChat]);

  return (
    <div className="flex h-full w-full flex-col border-r border-slate-700/50 md:w-[360px]" data-chat-sidebar>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-700/50 p-4">
        <h2 className="text-lg font-semibold text-slate-100">Messages</h2>
        <button
          onClick={() => setShowNewChat(!showNewChat)}
          className="rounded-lg bg-cyan-600 p-2 text-white transition hover:bg-cyan-700"
          title="New conversation"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </div>

      {/* New Chat Dialog */}
      {showNewChat && (
        <div className="border-b border-slate-700/50 bg-slate-800/80 p-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">New Conversation</h3>
            <button
              onClick={() => {
                setShowNewChat(false);
                setUserSearchQuery('');
                setSearchResults([]);
              }}
              className="text-slate-400 hover:text-slate-200"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <input
            type="text"
            placeholder="Search users..."
            value={userSearchQuery}
            onChange={(e) => setUserSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-600 bg-slate-900/50 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
            autoFocus
          />
          {isSearching && (
            <div className="mt-2 text-center text-xs text-slate-400">Searching...</div>
          )}
          {searchResults.length > 0 && (
            <div className="mt-2 max-h-48 overflow-y-auto">
              {searchResults.map((userResult) => (
                <button
                  key={userResult.id}
                  onClick={() => handleStartConversation(userResult.id)}
                  className="w-full rounded-lg p-2 text-left hover:bg-slate-700/50"
                >
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-indigo-600 text-xs font-semibold text-white">
                      {userResult.name
                        .split(' ')
                        .map((n: string) => n[0])
                        .join('')
                        .toUpperCase()
                        .slice(0, 2)}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-200">{userResult.name}</p>
                      <p className="text-xs text-slate-400">{userResult.email}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Search */}
      <div className="border-b border-slate-700/50 p-2">
        <input
          type="text"
          placeholder="Search conversations..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-lg border border-slate-600 bg-slate-800/50 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
        />
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto">
        {filteredConversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center">
            {searchQuery ? (
              <>
                <div className="mb-4 h-12 w-12 rounded-full bg-slate-800 flex items-center justify-center">
                  <svg className="h-6 w-6 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <h3 className="text-sm font-semibold text-slate-300 mb-1">No conversations found</h3>
                <p className="text-xs text-slate-500">Try a different search term</p>
              </>
            ) : (
              <>
                <div className="mb-4 h-16 w-16 rounded-full bg-slate-800 flex items-center justify-center">
                  <svg className="h-8 w-8 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <h3 className="text-base font-semibold text-slate-200 mb-2">No conversations yet</h3>
                <p className="text-sm text-slate-400 mb-4 max-w-xs">
                  Start a new conversation to begin chatting with your team
                </p>
                <button
                  onClick={() => setShowNewChat(true)}
                  className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-700 transition-colors"
                >
                  Start New Conversation
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-700/30">
            {filteredConversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              const avatar = getConversationAvatar(conv);
              const name = getConversationName(conv);

              return (
                <button
                  key={conv.id}
                  onClick={() => selectConversation(conv.id)}
                  className={`w-full p-4 text-left transition-all ${
                    isActive
                      ? 'bg-cyan-600/20 border-l-2 border-cyan-500'
                      : 'hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {/* Avatar with status placeholder */}
                    <div className="relative flex-shrink-0">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-indigo-600 text-sm font-semibold text-white">
                        {avatar ? (
                          typeof avatar === 'string' && avatar.length <= 2 ? (
                            avatar
                          ) : (
                            <img src={avatar} alt={name} className="h-full w-full rounded-full object-cover" />
                          )
                        ) : (
                          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                            />
                          </svg>
                        )}
                      </div>
                      {/* Status indicator placeholder */}
                      {/* <div className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-slate-900 bg-green-500" /> */}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <p className={`truncate text-sm font-semibold ${isActive ? 'text-cyan-300' : 'text-slate-200'}`}>
                          {name}
                        </p>
                        {conv.lastMessageAt && (
                          <span className="ml-2 flex-shrink-0 text-xs text-slate-500">
                            {formatDistanceToNow(new Date(conv.lastMessageAt), { addSuffix: true, includeSeconds: false })}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 min-w-0 flex-1">
                          {/* Show sender name for group chats */}
                          {conv.type === 'group' && conv.lastMessage && conv.lastMessage.sender && (
                            <span className="text-xs font-medium text-slate-500 flex-shrink-0">
                              {conv.lastMessage.sender.name}:
                            </span>
                          )}
                          <p className="truncate text-xs text-slate-400">
                            {conv.lastMessage
                              ? conv.lastMessage.type === 'file'
                                ? `📎 ${conv.lastMessage.fileName || 'File'}`
                                : conv.lastMessage.content
                              : 'No messages yet'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {/* Muted indicator */}
                          {conv.muted && (
                            <svg className="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                            </svg>
                          )}
                          {/* Snoozed indicator */}
                          {conv.snoozedUntil && new Date(conv.snoozedUntil) > new Date() && (
                            <svg className="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          )}
                          {/* Unread badge */}
                          {conv.unreadCount > 0 && (
                            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-cyan-600 px-1.5 text-xs font-bold text-white">
                              {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatSidebar;

