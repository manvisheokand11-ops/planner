import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { UserModel, type ServerRole } from '../models/User.js';

export interface AuthUser {
  id: string;
  workspace_id: string;
  email: string;
  username?: string | null;
  full_name: string;
  role: ServerRole;
  assigned_company_ids: string[];
  status: 'active' | 'invited' | 'deactivated';
  avatar_url?: string | null;
  job_title?: string | null;
  timezone: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export interface JwtPayloadShape {
  sub: string;
  workspace_id: string;
  role: ServerRole;
}

export function signAuthToken(user: { id: string; workspace_id: string; role: ServerRole }): string {
  const payload: JwtPayloadShape = {
    sub: user.id,
    workspace_id: user.workspace_id,
    role: user.role,
  };
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Missing bearer token.' });
      return;
    }

    const decoded = jwt.verify(token, env.jwtSecret) as JwtPayloadShape;
    const userDoc = await UserModel.findById(decoded.sub);
    if (!userDoc) {
      res.status(401).json({ error: 'Account no longer exists.' });
      return;
    }
    if (userDoc.status === 'deactivated') {
      res.status(403).json({ error: 'Your account has been deactivated by an administrator.' });
      return;
    }

    req.user = {
      id: userDoc._id,
      workspace_id: userDoc.workspace_id,
      email: userDoc.email,
      username: userDoc.username ?? null,
      full_name: userDoc.full_name,
      role: userDoc.role,
      assigned_company_ids: userDoc.assigned_company_ids ?? [],
      status: userDoc.status,
      avatar_url: userDoc.avatar_url ?? null,
      job_title: userDoc.job_title ?? null,
      timezone: userDoc.timezone || 'UTC',
    };
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error && err.name === 'TokenExpiredError'
        ? 'Session expired. Please sign in again.'
        : 'Invalid authentication token.',
    });
  }
}
