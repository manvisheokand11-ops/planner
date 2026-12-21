import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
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
  full_name: z.string().min(2),
  password: z.string().min(6, 'Initial password must be at least 6 characters.').optional(),
  role: z.enum(['super_admin', 'company_manager', 'team_member', 'client']),
  assigned_company_ids: z.array(z.string()).optional(),
  job_title: z.string().optional(),
  status: z.enum(['active', 'invited', 'deactivated']).optional(),
});

const updateUserSchema = z.object({
  full_name: z.string().min(2).optional(),
  role: z.enum(['super_admin', 'company_manager', 'team_member', 'client']).optional(),
  assigned_company_ids: z.array(z.string()).optional(),
  job_title: z.string().optional(),
  status: z.enum(['active', 'invited', 'deactivated']).optional(),
  password: z.string().min(6).optional(),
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

// Admin-created Team Member and Client accounts
usersRouter.post(
  '/',
  requireRole('super_admin', 'company_manager'),
  validateBody(createUserSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const actor = req.user!;
      const body = req.body as z.infer<typeof createUserSchema>;

      if (actor.role === 'company_manager' && body.role === 'super_admin') {
        throw new HttpError(403, 'Only Super Admin can create Super Admin accounts.');
      }

      const normalizedEmail = body.email.toLowerCase();
      const existing = await UserModel.findOne({ email: normalizedEmail });
      if (existing) {
        throw new HttpError(409, 'A user with this email already exists.');
      }

      const initialPassword =
        body.password?.trim() ||
        (body.role === 'client' ? 'Client@123!' : 'Team@123!');
      const passwordHash = await bcrypt.hash(initialPassword, 10);

      const newUser = await UserModel.create({
        _id: `usr-${crypto.randomUUID().slice(0, 10)}`,
        workspace_id: actor.workspace_id,
        email: normalizedEmail,
        passwordHash,
        full_name: body.full_name.trim(),
        role: body.role,
        assigned_company_ids: body.assigned_company_ids ?? [],
        status: body.status ?? 'active',
        job_title:
          body.job_title?.trim() ||
          (body.role === 'client'
            ? 'Client Reviewer'
            : body.role === 'company_manager'
              ? 'Company Manager'
              : body.role === 'super_admin'
                ? 'Super Admin'
                : 'Team Member'),
        timezone: actor.timezone || 'UTC',
      });

      await ActivityLogModel.create({
        workspace_id: actor.workspace_id,
        actor_name: actor.full_name,
        action: `Created ${body.role.replace('_', ' ')} account`,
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
  requireRole('super_admin', 'company_manager'),
  validateBody(updateUserSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const actor = req.user!;
      const body = req.body as z.infer<typeof updateUserSchema>;
      const target = await UserModel.findOne({
        _id: req.params.id,
        workspace_id: actor.workspace_id,
      });
      if (!target) throw new HttpError(404, 'Team member or client account not found.');

      if (actor.role !== 'super_admin' && (target.role === 'super_admin' || body.role === 'super_admin')) {
        throw new HttpError(403, 'Only Super Admin can modify Super Admin accounts.');
      }

      if (body.full_name !== undefined) target.full_name = body.full_name.trim();
      if (body.role !== undefined) target.role = body.role;
      if (body.assigned_company_ids !== undefined) {
        target.assigned_company_ids = body.assigned_company_ids;
      }
      if (body.job_title !== undefined) target.job_title = body.job_title;
      if (body.status !== undefined) target.status = body.status;
      if (body.password) {
        target.passwordHash = await bcrypt.hash(body.password, 10);
      }

      await target.save();

      await ActivityLogModel.create({
        workspace_id: actor.workspace_id,
        actor_name: actor.full_name,
        action: 'Updated user account / permissions',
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
