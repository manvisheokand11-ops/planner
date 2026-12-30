import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { ensureFirebaseAuthUser } from '../config/firebase.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { requireRole } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import { ActivityLogModel, NotificationModel } from '../models/Operations.js';
import { UserModel } from '../models/User.js';

export const usersRouter = Router();
usersRouter.use(requireAuth);

const createUserSchema = z.object({
  email: z.string().email(),
  username: z.string().min(3).optional(),
  full_name: z.string().min(2),
  password: z.string().min(8, 'Password must be at least 8 characters.').optional(),
  role: z.enum(['super_admin', 'company_manager', 'team_member', 'client']),
  assigned_company_ids: z.array(z.string()).optional(),
  job_title: z.string().optional(),
  status: z.enum(['active', 'invited', 'deactivated']).optional(),
});

const updateUserSchema = z.object({
  full_name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  role: z.enum(['super_admin', 'company_manager', 'team_member', 'client']).optional(),
  assigned_company_ids: z.array(z.string()).optional(),
  job_title: z.string().optional(),
  status: z.enum(['active', 'invited', 'deactivated']).optional(),
  password: z.string().min(8, 'Password must be at least 8 characters.').optional(),
});

usersRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    if (user.role === 'client') {
      // Clients can only see agency managers handling their companies, never other clients or team internals
      const docs = await UserModel.find({
        workspace_id: user.workspace_id,
        role: { $in: ['super_admin', 'company_manager'] },
        status: 'active',
      });
      res.json({ users: docs.map((d) => d.toJSON()) });
      return;
    }

    const docs = await UserModel.find({ workspace_id: user.workspace_id }).sort({ created_at: 1 });
    res.json({ users: docs.map((d) => d.toJSON()) });
  } catch (err) {
    next(err);
  }
});

// Super Admin creates individual Team Member, Company Manager, Client, or Admin accounts
usersRouter.post(
  '/',
  requireRole('super_admin'),
  validateBody(createUserSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const actor = req.user!;
      const body = req.body as z.infer<typeof createUserSchema>;

      if (body.role === 'super_admin') {
        throw new HttpError(
          403,
          'Only one Super Admin account is allowed. Additional Super Admin accounts cannot be created.'
        );
      }

      const normalizedEmail = body.email.toLowerCase();
      const existing = await UserModel.findOne({ email: normalizedEmail });
      if (existing) {
        throw new HttpError(409, 'A user with this email already exists.');
      }

      const explicitPassword = body.password?.trim() || '';
      const isInviteMode = !explicitPassword;
      // Never use a shared default password; invited users get a unique random unguessable secret until activated
      const rawPassword = explicitPassword || crypto.randomBytes(32).toString('hex');
      const passwordHash = await bcrypt.hash(rawPassword, 10);

      let firebaseUid: string | null = null;
      if (explicitPassword) {
        try {
          const fbRes = await ensureFirebaseAuthUser({
            email: normalizedEmail,
            password: explicitPassword,
            displayName: body.full_name.trim(),
            workspaceId: actor.workspace_id,
          });
          firebaseUid = fbRes?.uid ?? null;
        } catch {
          // Do not block local DB persistence if Firebase Admin is not configured in test/dev
        }
      }

      let resetTokenHash: string | null = null;
      let resetTokenExpiresAt: Date | null = null;
      if (isInviteMode) {
        const inviteToken = crypto.randomBytes(24).toString('hex');
        resetTokenHash = crypto.createHash('sha256').update(inviteToken).digest('hex');
        resetTokenExpiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
      }

      const newUser = await UserModel.create({
        _id: `usr-${crypto.randomUUID().slice(0, 10)}`,
        workspace_id: actor.workspace_id,
        email: normalizedEmail,
        passwordHash,
        full_name: body.full_name.trim(),
        role: body.role,
        assigned_company_ids: body.assigned_company_ids ?? [],
        status: isInviteMode ? 'invited' : (body.status ?? 'active'),
        created_by_admin: true,
        firebase_uid: firebaseUid,
        resetTokenHash,
        resetTokenExpiresAt,
        job_title:
          body.job_title?.trim() ||
          (body.role === 'client'
            ? 'Client Reviewer'
            : body.role === 'company_manager'
              ? 'Company Manager'
              : 'Team Member'),
        timezone: actor.timezone || 'UTC',
      });

      await ActivityLogModel.create({
        workspace_id: actor.workspace_id,
        actor_name: actor.full_name,
        action: isInviteMode
          ? `Invited ${body.role.replace('_', ' ')} account`
          : `Created ${body.role.replace('_', ' ')} account`,
        entity_type: 'team',
        entity_label: newUser.full_name,
      });

      await NotificationModel.create({
        workspace_id: actor.workspace_id,
        route: 'super_admin',
        title: `New account created: ${newUser.full_name}`,
        description: `${newUser.email} (${newUser.role})`,
        type: 'info',
      });

      res.status(201).json({ user: newUser.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

usersRouter.patch(
  '/:id',
  requireRole('super_admin'),
  validateBody(updateUserSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const actor = req.user!;
      const body = req.body as z.infer<typeof updateUserSchema>;
      const target = await UserModel.findOne({
        _id: req.params.id,
        workspace_id: actor.workspace_id,
      });
      if (!target) throw new HttpError(404, 'User account not found.');

      if (target._id === actor.id) {
        if (body.role && body.role !== 'super_admin') {
          throw new HttpError(400, 'You cannot downgrade your own active Super Admin role.');
        }
        if (body.status === 'deactivated') {
          throw new HttpError(400, 'You cannot deactivate your own active Super Admin account.');
        }
      }

      if (body.email !== undefined) {
        const nextEmail = body.email.toLowerCase();
        if (nextEmail !== target.email) {
          const duplicate = await UserModel.findOne({
            email: nextEmail,
            _id: { $ne: target._id },
          });
          if (duplicate) {
            throw new HttpError(409, 'Another account with this email already exists.');
          }
          target.email = nextEmail;
        }
      }

      if (body.full_name !== undefined) target.full_name = body.full_name.trim();
      if (body.role !== undefined) {
        if (body.role === 'super_admin' && target.role !== 'super_admin') {
          throw new HttpError(403, 'Cannot promote another user to Super Admin.');
        }
        target.role = body.role;
      }
      if (body.assigned_company_ids !== undefined && target.role !== 'super_admin') {
        target.assigned_company_ids = body.assigned_company_ids;
      }
      if (body.job_title !== undefined) target.job_title = body.job_title;
      if (body.status !== undefined) target.status = body.status;
      if (body.password) {
        target.passwordHash = await bcrypt.hash(body.password, 10);
        target.resetTokenHash = null;
        target.resetTokenExpiresAt = null;
        if (target.status === 'invited') {
          target.status = 'active';
        }
      }

      await target.save();

      await ActivityLogModel.create({
        workspace_id: actor.workspace_id,
        actor_name: actor.full_name,
        action: body.password
          ? 'Reset user password'
          : 'Updated user account / permissions',
        entity_type: 'team',
        entity_label: target.full_name,
      });

      res.json({ user: target.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

usersRouter.delete(
  '/:id',
  requireRole('super_admin'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const actor = req.user!;
      if (req.params.id === actor.id) {
        throw new HttpError(400, 'You cannot remove your own active Super Admin account.');
      }
      const deleted = await UserModel.findOneAndDelete({
        _id: req.params.id,
        workspace_id: actor.workspace_id,
      });
      if (!deleted) throw new HttpError(404, 'Account not found.');

      await ActivityLogModel.create({
        workspace_id: actor.workspace_id,
        actor_name: actor.full_name,
        action: 'Removed user account',
        entity_type: 'team',
        entity_label: deleted.full_name,
      });

      res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      next(err);
    }
  }
);
