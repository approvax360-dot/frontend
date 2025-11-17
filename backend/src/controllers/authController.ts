import { Request, Response } from 'express';
import prisma from '../database';

// Simple token generation - just base64 encode user ID
const generateSimpleToken = (userId: string): string => {
  return Buffer.from(userId).toString('base64');
};

const verifySimpleToken = (token: string): string | null => {
  try {
    return Buffer.from(token, 'base64').toString('utf-8');
  } catch {
    return null;
  }
};

export const signup = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, role, departmentId } = req.body;

    if (!name || !email || !password) {
      res.status(400).json({ error: 'Name, email, and password are required' });
      return;
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      res.status(400).json({ error: 'User already exists' });
      return;
    }

    // Save password as plaintext (simple authentication)
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: password, // Store as plaintext
        role: role || 'assignee',
        departmentId,
        active: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        departmentId: true,
        active: true,
      },
    });

    const token = generateSimpleToken(user.id);

    res.status(201).json({
      user,
      token,
    });
  } catch (error: any) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.active) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    // Simple password comparison (direct comparison)
    if (user.password !== password) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const token = generateSimpleToken(user.id);

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        departmentId: user.departmentId,
        active: user.active,
      },
      token,
    });
  } catch (error: any) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Failed to login' });
  }
};

// Export token utilities for middleware
export { generateSimpleToken, verifySimpleToken };
