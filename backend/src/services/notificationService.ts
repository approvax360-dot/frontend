import prisma from '../database';

export interface CreateNotificationParams {
  userId: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  metadata?: Record<string, any>;
}

/**
 * Create a notification for a user
 */
export const createNotification = async (params: CreateNotificationParams) => {
  try {
    const notification = await prisma.notification.create({
      data: {
        userId: params.userId,
        type: params.type,
        title: params.title,
        message: params.message,
        link: params.link || null,
        metadata: params.metadata ? JSON.stringify(params.metadata) : null,
      },
    });

    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
};

/**
 * Create notifications for multiple users
 */
export const createNotificationsForUsers = async (
  userIds: string[],
  params: Omit<CreateNotificationParams, 'userId'>
) => {
  try {
    const notifications = await Promise.all(
      userIds.map((userId) =>
        createNotification({
          ...params,
          userId,
        })
      )
    );

    return notifications;
  } catch (error) {
    console.error('Error creating notifications for users:', error);
    throw error;
  }
};

/**
 * Notification type helpers
 */
export const NotificationTypes = {
  TASK_ASSIGNED: 'task_assigned',
  APPROVAL_REQUIRED: 'approval_required',
  TASK_COMPLETED: 'task_completed',
  COMMENT_ADDED: 'comment_added',
  DOCUMENT_SUBMITTED: 'document_submitted',
  TASK_FORWARDED: 'task_forwarded',
  PERMISSION_GRANTED: 'permission_granted',
  TASK_OVERDUE: 'task_overdue',
  APPROVAL_APPROVED: 'approval_approved',
  APPROVAL_REJECTED: 'approval_rejected',
} as const;

/**
 * Helper to create task assignment notification
 */
export const notifyTaskAssigned = async (
  assigneeId: string,
  taskId: string,
  taskTitle: string,
  assignedBy: string
) => {
  return createNotification({
    userId: assigneeId,
    type: NotificationTypes.TASK_ASSIGNED,
    title: 'Task Assigned',
    message: `You've been assigned "${taskTitle}"`,
    link: `/tasks/${taskId}`,
    metadata: { taskId, assignedBy },
  });
};

/**
 * Helper to create approval required notification
 */
export const notifyApprovalRequired = async (
  approverId: string,
  taskId: string,
  taskTitle: string,
  amount?: number
) => {
  return createNotification({
    userId: approverId,
    type: NotificationTypes.APPROVAL_REQUIRED,
    title: 'Approval Required',
    message: amount
      ? `"${taskTitle}" ($${amount.toLocaleString()}) needs your approval`
      : `"${taskTitle}" needs your approval`,
    link: `/tasks/${taskId}`,
    metadata: { taskId, amount },
  });
};

/**
 * Helper to create comment notification
 */
export const notifyCommentAdded = async (
  userId: string,
  taskId: string,
  taskTitle: string,
  commenterName: string
) => {
  return createNotification({
    userId,
    type: NotificationTypes.COMMENT_ADDED,
    title: 'New Comment',
    message: `${commenterName} commented on "${taskTitle}"`,
    link: `/tasks/${taskId}`,
    metadata: { taskId },
  });
};

/**
 * Helper to create permission granted notification
 */
export const notifyPermissionGranted = async (
  userId: string,
  projectId: string,
  projectName: string,
  role: string,
  grantedBy: string
) => {
  return createNotification({
    userId,
    type: NotificationTypes.PERMISSION_GRANTED,
    title: 'Access Granted',
    message: `You've been granted ${role} access to "${projectName}"`,
    link: `/workspace?projectId=${projectId}`,
    metadata: { projectId, role, grantedBy },
  });
};



