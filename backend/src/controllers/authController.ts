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

    // Set CORS headers before any response
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin');
    } else {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    // Case-insensitive email lookup
    const user = await prisma.user.findFirst({
      where: {
        email: {
          equals: email,
          mode: 'insensitive', // Case-insensitive for MongoDB
        },
      },
    });

    if (!user) {
      console.log(`Login attempt failed: User not found for email: ${email}`);
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    if (!user.active) {
      console.log(`Login attempt failed: User ${email} is inactive`);
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    // Simple password comparison (direct comparison)
    if (user.password !== password) {
      console.log(`Login attempt failed: Password mismatch for ${email}`);
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    console.log(`Login successful for user: ${user.email}`);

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

// Verify token endpoint - check if token is still valid
export const verifyToken = async (req: any, res: Response): Promise<void> => {
  try {
    // If we reach here, token is valid (authenticate middleware passed)
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        departmentId: true,
        active: true,
      },
    });

    if (!user || !user.active) {
      res.status(401).json({ error: 'User not found or inactive' });
      return;
    }

    res.json({
      valid: true,
      user,
    });
  } catch (error: any) {
    console.error('Token verification error:', error);
    res.status(500).json({ error: 'Failed to verify token' });
  }
};

// Reset password (admin only or by email)
export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, newPassword, adminPassword } = req.body;

    if (!email || !newPassword) {
      res.status(400).json({ error: 'Email and new password are required' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // If adminPassword is provided, verify it's an admin
    if (adminPassword) {
      const admin = await prisma.user.findFirst({
        where: { role: 'admin', password: adminPassword, active: true },
      });

      if (!admin) {
        res.status(403).json({ error: 'Invalid admin credentials' });
        return;
      }
    }

    // Update password
    await prisma.user.update({
      where: { id: user.id },
      data: { password: newPassword },
    });

    res.json({ message: 'Password reset successfully' });
  } catch (error: any) {
    console.error('Password reset error:', error);
    res.status(500).json({ error: 'Failed to reset password' });
  }
};

// Change password (for logged-in users)
export const changePassword = async (req: any, res: Response): Promise<void> => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.userId;

    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: 'Current password and new password are required' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // Verify current password
    if (user.password !== currentPassword) {
      res.status(401).json({ error: 'Current password is incorrect' });
      return;
    }

    // Update password
    await prisma.user.update({
      where: { id: userId },
      data: { password: newPassword },
    });

    res.json({ message: 'Password changed successfully' });
  } catch (error: any) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Failed to change password' });
  }
};

// Export token utilities for middleware
export { generateSimpleToken, verifySimpleToken };
