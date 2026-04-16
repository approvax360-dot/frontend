import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { useChatStore } from '../stores/chatStore';

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};

interface SocketProviderProps {
  children: ReactNode;
}

export const SocketProvider: React.FC<SocketProviderProps> = ({ children }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('accessToken') || localStorage.getItem('token');
    if (token) {
      const SOCKET_URL = import.meta.env.VITE_API_URL || 
        (import.meta.env.MODE === 'development' 
          ? 'http://localhost:3001' 
          : 'https://api.approvax360.cloud');
      
      const newSocket = io(SOCKET_URL, {
        auth: {
          token: token,
        },
      });

      newSocket.on('connect', () => {
        setIsConnected(true);
        console.log('Connected to server');
        
        // Join user room for notifications
        try {
          const userStr = localStorage.getItem('user');
          if (userStr) {
            const user = JSON.parse(userStr);
            if (user?.id) {
              newSocket.emit('join', user.id);
            }
          }
        } catch (error) {
          console.error('Failed to get user from localStorage:', error);
        }
      });

      newSocket.on('disconnect', () => {
        setIsConnected(false);
        console.log('Disconnected from server');
      });

      // Global chat notification listener — runs regardless of which page or
      // conversation the user is viewing. Fires when someone sends a message
      // (including @mention messages bridged from task comments).
      // Uses Zustand's getState() so we don't need a hook inside a context.
      newSocket.on('new_chat_notification', (data: {
        conversationId: string;
        message: any;
        senderId: string;
      }) => {
        let currentUserId: string | undefined;
        try {
          const userStr = localStorage.getItem('user');
          if (userStr) {
            currentUserId = JSON.parse(userStr)?.id;
          }
        } catch { /* ignore */ }

        const { addMessage } = useChatStore.getState();
        addMessage(data.message, currentUserId);
      });

      setSocket(newSocket);

      return () => {
        newSocket.close();
      };
    }
  }, []);

  // Always provide context, even if socket is null
  const value = {
    socket,
    isConnected,
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};