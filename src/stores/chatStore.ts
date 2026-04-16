import { create } from 'zustand';
import api from '../services/api';

export interface Conversation {
  id: string;
  type: 'direct' | 'group';
  name?: string;
  avatar?: string;
  lastMessage?: Message | null;
  participants: Array<{
    id: string;
    name: string;
    email: string;
  }>;
  unreadCount: number;
  muted: boolean;
  snoozedUntil?: string | null;
  lastMessageAt?: string | null;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  sender?: {
    id: string;
    name: string;
    email: string;
  };
  content: string;
  type: 'text' | 'image' | 'file' | 'system' | 'task_mention';
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  replyToId?: string;
  replyTo?: Message;
  reactions?: Array<{
    emoji: string;
    userId: string;
    user: {
      id: string;
      name: string;
    };
  }>;
  readBy?: Array<{
    userId: string;
    readAt: string;
  }>;
  taskId?: string | null;
  commentId?: string | null;
  taskMetadata?: { title?: string; status?: string; link?: string } | null;
  createdAt: string;
  updatedAt: string;
}

interface ChatStore {
  conversations: Conversation[];
  activeConversationId: string | null;
  messages: Record<string, Message[]>;
  typingUsers: Record<string, string[]>;
  unreadCounts: Record<string, number>;
  totalUnreadCount: number;
  loading: boolean;
  error: string | null;
  isPanelOpen: boolean;

  // Actions
  fetchConversations: () => Promise<void>;
  selectConversation: (conversationId: string | null) => void;
  fetchMessages: (conversationId: string) => Promise<void>;
  sendMessage: (conversationId: string, content: string, type?: string, fileUrl?: string, fileName?: string, fileSize?: number, replyToId?: string) => Promise<void>;
  markAsRead: (messageId: string) => Promise<void>;
  addReaction: (messageId: string, emoji: string) => Promise<void>;
  createConversation: (type: 'direct' | 'group', userIds: string[], name?: string, description?: string, avatar?: string) => Promise<Conversation>;
  updateTyping: (conversationId: string, userId: string, isTyping: boolean) => void;
  addMessage: (message: Message, currentUserId?: string) => void;
  updateMessageRead: (messageId: string, userId: string, readAt: string) => void;
  setPanelOpen: (open: boolean) => void;
  snoozeConversation: (conversationId: string, duration: number) => Promise<void>;
}

export const useChatStore = create<ChatStore>((set, get) => ({
  conversations: [],
  activeConversationId: null,
  messages: {},
  typingUsers: {},
  unreadCounts: {},
  totalUnreadCount: 0,
  loading: false,
  error: null,
  isPanelOpen: false,

  fetchConversations: async () => {
    try {
      set({ loading: true, error: null });
      const response = await api.get('/chat/conversations');
      let conversations: Conversation[] = response.data || [];
      const activeId = get().activeConversationId;
      const currentConversations = get().conversations;

      // Preserve active conversation if it exists in store but not in API response
      // (fixes sidebar showing "No conversations yet" when user has an active chat)
      const activeConv = activeId ? currentConversations.find((c) => c.id === activeId) : null;
      if (activeConv && !conversations.some((c: Conversation) => c.id === activeId)) {
        conversations = [activeConv, ...conversations];
      }

      // Calculate total unread count (excluding snoozed conversations)
      const now = new Date();
      const totalUnread = conversations.reduce((sum: number, conv: Conversation) => {
        // Don't count snoozed conversations
        if (conv.snoozedUntil && new Date(conv.snoozedUntil) > now) {
          return sum;
        }
        return sum + conv.unreadCount;
      }, 0);

      // Build unread counts map
      const unreadCounts: Record<string, number> = {};
      conversations.forEach((conv: Conversation) => {
        unreadCounts[conv.id] = conv.unreadCount;
      });

      set({
        conversations,
        unreadCounts,
        totalUnreadCount: totalUnread,
        loading: false,
      });

      // If there's an active conversation, ensure messages are loaded
      if (activeId) {
        get().fetchMessages(activeId);
      }
    } catch (error: any) {
      console.error('Failed to fetch conversations:', error);
      set({ error: error.message || 'Failed to fetch conversations', loading: false });
    }
  },

  selectConversation: (conversationId: string | null) => {
    set({ activeConversationId: conversationId });
    // Always fetch messages when selecting a conversation to ensure history loads
    if (conversationId) {
      get().fetchMessages(conversationId);
    }
  },

  fetchMessages: async (conversationId: string) => {
    try {
      const response = await api.get(`/chat/conversations/${conversationId}/messages`);
      const { messages: fetchedMessages } = response.data;
      
      set((state) => {
        const existingMessages = state.messages[conversationId] || [];
        // Merge and deduplicate messages by ID
        const messageMap = new Map();
        
        // Add existing messages first
        existingMessages.forEach((msg: Message) => {
          messageMap.set(msg.id, msg);
        });
        
        // Add fetched messages (will overwrite duplicates)
        (fetchedMessages || []).forEach((msg: Message) => {
          messageMap.set(msg.id, msg);
        });
        
        // Convert back to array and sort by createdAt
        const mergedMessages = Array.from(messageMap.values()).sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        
        return {
          messages: {
            ...state.messages,
            [conversationId]: mergedMessages,
          },
        };
      });
    } catch (error: any) {
      console.error('Failed to fetch messages:', error);
    }
  },

  sendMessage: async (
    conversationId: string,
    content: string,
    type = 'text',
    fileUrl?: string,
    fileName?: string,
    fileSize?: number,
    replyToId?: string
  ) => {
    try {
      const response = await api.post(`/chat/conversations/${conversationId}/messages`, {
        content,
        type,
        fileUrl,
        fileName,
        fileSize,
        replyToId,
      });

      const newMessage = response.data;
      
      // Optimistically add message to local state (only if not already present)
      set((state) => {
        const existingMessages = state.messages[conversationId] || [];
        // Check if message already exists to prevent duplicates
        if (existingMessages.some((m) => m.id === newMessage.id)) {
          return state;
        }
        return {
          messages: {
            ...state.messages,
            [conversationId]: [...existingMessages, newMessage],
          },
        };
      });

      // Refresh conversations to update last message
      get().fetchConversations();
    } catch (error: any) {
      console.error('Failed to send message:', error);
      throw error;
    }
  },

  markAsRead: async (messageId: string) => {
    try {
      await api.post(`/chat/messages/${messageId}/read`);
      // Update local state if needed
    } catch (error: any) {
      console.error('Failed to mark as read:', error);
    }
  },

  addReaction: async (messageId: string, emoji: string) => {
    try {
      await api.post(`/chat/messages/${messageId}/reactions`, { emoji });
      // Refresh messages to get updated reactions
      const activeId = get().activeConversationId;
      if (activeId) {
        get().fetchMessages(activeId);
      }
    } catch (error: any) {
      console.error('Failed to add reaction:', error);
    }
  },

  createConversation: async (
    type: 'direct' | 'group',
    userIds: string[],
    name?: string,
    description?: string,
    avatar?: string
  ) => {
    try {
      const response = await api.post('/chat/conversations', {
        type,
        userIds,
        name,
        description,
        avatar,
      });
      
      const newConversation = response.data;
      
      // Add to conversations list, avoiding duplicates
      set((state) => {
        const exists = state.conversations.some(c => c.id === newConversation.id);
        if (exists) {
          // Update existing conversation
          return {
            conversations: state.conversations.map(c => 
              c.id === newConversation.id ? newConversation : c
            ),
          };
        }
        // Add new conversation at the beginning
        return {
          conversations: [newConversation, ...state.conversations],
        };
      });

      return newConversation;
    } catch (error: any) {
      console.error('Failed to create conversation:', error);
      throw error;
    }
  },

  updateTyping: (conversationId: string, userId: string, isTyping: boolean) => {
    set((state) => {
      const currentTyping = state.typingUsers[conversationId] || [];
      let updatedTyping: string[];

      if (isTyping) {
        updatedTyping = currentTyping.includes(userId)
          ? currentTyping
          : [...currentTyping, userId];
      } else {
        updatedTyping = currentTyping.filter((id) => id !== userId);
      }

      return {
        typingUsers: {
          ...state.typingUsers,
          [conversationId]: updatedTyping,
        },
      };
    });
  },

  addMessage: (message: Message, currentUserId?: string) => {
    set((state) => {
      const conversationMessages = state.messages[message.conversationId] || [];
      
      // Check if message already exists
      if (conversationMessages.some((m) => m.id === message.id)) {
        return state;
      }

      // Only increment unread if message is not from current user and not in active conversation
      const isFromCurrentUser = currentUserId ? message.senderId === currentUserId : false;
      const isActiveConversation = message.conversationId === state.activeConversationId;
      const shouldIncrementUnread = !isFromCurrentUser && !isActiveConversation;

      const newUnreadCounts = {
        ...state.unreadCounts,
        [message.conversationId]: shouldIncrementUnread
          ? (state.unreadCounts[message.conversationId] || 0) + 1
          : state.unreadCounts[message.conversationId] || 0,
      };

      // Keep totalUnreadCount in sync immediately (fetchConversations will confirm later)
      const newTotal = Object.values(newUnreadCounts).reduce((sum: number, n) => sum + (n as number), 0);

      return {
        messages: {
          ...state.messages,
          [message.conversationId]: [...conversationMessages, message],
        },
        unreadCounts: newUnreadCounts,
        totalUnreadCount: newTotal,
      };
    });

    // Refresh conversations to update last message
    get().fetchConversations();
  },

  updateMessageRead: (messageId: string, userId: string, readAt: string) => {
    set((state) => {
      const activeId = state.activeConversationId;
      if (!activeId) return state;

      const messages = state.messages[activeId] || [];
      const updatedMessages = messages.map((msg) => {
        if (msg.id === messageId) {
          return {
            ...msg,
            readBy: [
              ...(msg.readBy || []),
              { userId, readAt },
            ],
          };
        }
        return msg;
      });

      return {
        messages: {
          ...state.messages,
          [activeId]: updatedMessages,
        },
      };
    });
  },

  setPanelOpen: (open: boolean) => {
    set({ isPanelOpen: open });
  },

  snoozeConversation: async (conversationId: string, duration: number) => {
    try {
      await api.post(`/chat/conversations/${conversationId}/snooze`, { duration });
      // Refresh conversations
      get().fetchConversations();
    } catch (error: any) {
      console.error('Failed to snooze conversation:', error);
      throw error;
    }
  },
}));

