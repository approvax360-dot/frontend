import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { prisma } from '../utils/prismaClient';

// Get all personal tasks for the logged-in user
export const getPersonalTasks = async (req: AuthRequest, res: Response) => {
  try {
    const tasks = await prisma.personalTask.findMany({
      where: { userId: req.user!.userId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve personal tasks' });
  }
};

// Create a new personal task
export const createPersonalTask = async (req: AuthRequest, res: Response) => {
  try {
    console.log('[createPersonalTask] Request received:', {
      body: req.body,
      userId: req.user?.userId,
    });
    const { title, content, dueDate, reminderAt, category, priority } = req.body;
    if (!title) {
      console.log('[createPersonalTask] Validation failed: title is required');
      return res.status(400).json({ error: 'Title is required' });
    }
    const newTask = await prisma.personalTask.create({
      data: {
        title,
        content,
        dueDate: dueDate ? new Date(dueDate) : null,
        reminderAt: reminderAt ? new Date(reminderAt) : null,
        category: category || 'task',
        priority: priority || 'medium',
        userId: req.user!.userId,
      },
    });
    console.log('[createPersonalTask] Task created successfully:', newTask.id);
    res.status(201).json(newTask);
  } catch (error) {
    console.error('[createPersonalTask] Error:', error);
    res.status(500).json({ error: 'Failed to create personal task' });
  }
};

// Update a personal task
export const updatePersonalTask = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { title, content, dueDate, reminderAt, category, priority, completed } = req.body;

    const task = await prisma.personalTask.findUnique({ where: { id } });
    if (!task || task.userId !== req.user!.userId) {
      return res.status(404).json({ error: 'Task not found or access denied' });
    }

    const updatedTask = await prisma.personalTask.update({
      where: { id },
      data: {
        title,
        content,
        dueDate: dueDate ? new Date(dueDate) : null,
        reminderAt: reminderAt ? new Date(reminderAt) : null,
        category,
        priority,
        completed,
      },
    });
    res.json(updatedTask);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update personal task' });
  }
};

// Delete a personal task
export const deletePersonalTask = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const task = await prisma.personalTask.findUnique({ where: { id } });

    if (!task || task.userId !== req.user!.userId) {
      return res.status(404).json({ error: 'Task not found or access denied' });
    }

    await prisma.personalTask.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete personal task' });
  }
};
