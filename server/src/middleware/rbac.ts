import type { NextFunction, Response } from 'express';
import type { ServerRole } from '../models/User.js';
import type { AuthenticatedRequest, AuthUser } from './auth.js';

export function isSuperAdmin(user: AuthUser): boolean {
  return user.role === 'super_admin';
}

export function isStaffRole(user: AuthUser): boolean {
  return (
    user.role === 'super_admin' ||
    user.role === 'company_manager' ||
    user.role === 'team_member'
  );
}

export function isClientRole(user: AuthUser): boolean {
  return user.role === 'client';
}

export function requireRole(...roles: ServerRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        error: 'You do not have permission to perform this action.',
      });
      return;
    }
    next();
  };
}

/**
 * Checks whether the current user is permitted to access a specific client/company workspace.
 * Super Admins can access any company within their workspace.
 * Clients and restricted Team Members / Company Managers can only access assigned_company_ids
 * (unless a staff member has empty assigned_company_ids? No: for strict isolation,
 * clients MUST always have companyId in assigned_company_ids; staff with empty assigned_company_ids
 * are restricted to assigned companies too if assigned, or super_admin has unrestricted access).
 */
export function canAccessCompany(user: AuthUser, companyId?: string | null): boolean {
  if (user.role === 'super_admin') return true;
  if (!companyId) return false;
  return user.assigned_company_ids.includes(companyId);
}

export function getAllowedCompanyIds(user: AuthUser): string[] | null {
  if (user.role === 'super_admin') return null; // null = unrestricted inside workspace
  return user.assigned_company_ids;
}

/**
 * Builds a MongoDB filter ensuring tenant + client isolation across all queries.
 */
export function buildCompanyScopedFilter(
  user: AuthUser,
  requestedCompanyId?: string | null,
  companyField: 'client_id' | 'company_id' | '_id' = 'client_id'
): { filter: Record<string, unknown>; forbidden: boolean } {
  const base: Record<string, unknown> = { workspace_id: user.workspace_id };

  if (user.role === 'super_admin') {
    if (requestedCompanyId) {
      base[companyField] = requestedCompanyId;
    }
    return { filter: base, forbidden: false };
  }

  const allowed = user.assigned_company_ids;
  if (requestedCompanyId) {
    if (!allowed.includes(requestedCompanyId)) {
      return { filter: base, forbidden: true };
    }
    base[companyField] = requestedCompanyId;
    return { filter: base, forbidden: false };
  }

  // Only records belonging to user's assigned companies
  base[companyField] = { $in: allowed };
  return { filter: base, forbidden: false };
}
