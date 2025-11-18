import prisma from '../database';
import { Document, AgendaItem } from '@prisma/client';

/**
 * Create a task from an action item in a MOM document
 */
export const createTaskFromActionItem = async (
  agendaItem: AgendaItem,
  document: Document,
  userId: string
): Promise<any> => {
  // Only create if autoCreateTask is true and assignee exists
  if (!agendaItem.autoCreateTask || !agendaItem.assignedToId) {
    return null;
  }

  // Get document with department info
  const docWithDept = await prisma.document.findUnique({
    where: { id: document.id },
    select: { departmentId: true },
  });

  // Parse due date
  let parsedDueDate: Date | null = null;
  if (agendaItem.dueDate) {
    parsedDueDate = new Date(agendaItem.dueDate);
  }

  // Create task with MOM context
  const task = await prisma.task.create({
    data: {
      title: agendaItem.title,
      description: `Action item from MOM: ${document.title}\n\n${agendaItem.description || ''}`,
      creatorId: userId,
      assigneeId: agendaItem.assignedToId,
      dueDate: parsedDueDate,
      startDate: document.meetingDate || new Date(),
      status: 'open',
      approvalType: '360', // Default for MOM action items
      departmentId: docWithDept?.departmentId || null,
      // Link back to MOM
      sourceDocumentId: document.id,
      sourceAgendaItemId: agendaItem.id,
    },
  });

  // Update agenda item with task link
  await prisma.agendaItem.update({
    where: { id: agendaItem.id },
    data: { taskId: task.id },
  });

  return task;
};

