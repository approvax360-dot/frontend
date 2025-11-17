import { Request, Response, NextFunction } from 'express';
import { verifySimpleToken } from '../controllers/authController';
import prisma from '../database';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    id: string; // alias for userId
    email: string;
    role: string;
  };
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'No token provided' });
      return;
    }

    const token = authHeader.substring(7);
    const userId = verifySimpleToken(token);

    if (!userId) {
      res.status(401).json({ error: 'Invalid token' });
      return;
    }

    // Verify user still exists and is active
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.active) {
      res.status(401).json({ error: 'User not found or inactive' });
      return;
    }

    req.user = {
      userId: user.id,
      id: user.id, // alias for userId
      email: user.email,
      role: user.role,
    };

    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// Alias for authenticate
export const authenticateToken = authenticate;

export const requireRole = (roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const roleArray = Array.isArray(roles) ? roles : [roles];
    if (!roleArray.includes(req.user.role)) {
      res.status(403).json({ 
        error: 'Insufficient permissions',
        required: roleArray,
        current: req.user.role,
      });
      return;
    }

    next();
  };
};

// Alias for requireRole (for backward compatibility)
export const authorize = requireRole;
