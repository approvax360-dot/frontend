import prisma from '../database';

/**
 * Get or create a direct conversation between two users
 */
export const getOrCreateDirectConversation = async (
  userId1: string,
  userId2: string
) => {
  // Check if direct conversation already exists
  const existingConversation = await prisma.conversation.findFirst({
    where: {
      type: 'direct',
      participants: {
        every: {
          userId: {
            in: [userId1, userId2],
          },
        },
      },
    },
    include: {
      participants: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      },
      createdBy: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });

  // Verify it has exactly 2 participants
  if (existingConversation && existingConversation.participants.length === 2) {
    const participantIds = existingConversation.participants.map((p) => p.userId);
    if (participantIds.includes(userId1) && participantIds.includes(userId2)) {
      return existingConversation;
    }
  }

  // Create new direct conversation
  const conversation = await prisma.conversation.create({
    data: {
      type: 'direct',
      createdById: userId1,
      participants: {
        create: [
          { userId: userId1, role: 'member' },
          { userId: userId2, role: 'member' },
        ],
      },
    },
    include: {
      participants: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      },
      createdBy: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });

  return conversation;
};

/**
 * Calculate unread message count for a conversation
 */
export const calculateUnreadCount = async (
  conversationId: string,
  userId: string
): Promise<number> => {
  const participant = await prisma.conversationParticipant.findUnique({
    where: {
      conversationId_userId: {
        conversationId,
        userId,
      },
    },
  });

  if (!participant || !participant.lastReadAt) {
    // Count all messages if never read
    return await prisma.message.count({
      where: {
        conversationId,
        deletedAt: null,
        senderId: { not: userId }, // Don't count own messages
      },
    });
  }

  // Count messages after last read
  return await prisma.message.count({
    where: {
      conversationId,
      createdAt: { gt: participant.lastReadAt },
      deletedAt: null,
      senderId: { not: userId },
    },
  });
};

/**
 * Format message for Socket.IO emission
 */
export const formatMessageForSocket = (message: any) => {
  return {
    id: message.id,
    conversationId: message.conversationId,
    senderId: message.senderId,
    sender: message.sender
      ? {
          id: message.sender.id,
          name: message.sender.name,
          email: message.sender.email,
        }
      : null,
    content: message.content,
    type: message.type,
    fileUrl: message.fileUrl,
    fileName: message.fileName,
    fileSize: message.fileSize,
    replyToId: message.replyToId,
    createdAt: message.createdAt,
    updatedAt: message.updatedAt,
  };
};

