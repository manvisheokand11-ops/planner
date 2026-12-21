import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { canAccessCompany, requireRole } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import { CompanyCommunicationModel, CompanyModel } from '../models/Company.js';
import { ActivityLogModel, NotificationModel } from '../models/Operations.js';
import { UserModel } from '../models/User.js';

export const companiesRouter = Router();
companiesRouter.use(requireAuth);

const createCompanySchema = z.object({
  name: z.string().min(2),
  industry: z.string().min(2),
  logo_url: z.string().nullable().optional(),
  location: z.string().optional(),
  description: z.string().optional(),
  services: z.array(z.string()).optional(),
  content_focus: z.array(z.string()).optional(),
  target_audience: z.string().optional(),
  brand_colors: z.array(z.string()).optional(),
  brand_fonts: z.array(z.string()).optional(),
  brand_guidelines: z.string().optional(),
  client_notes: z.string().optional(),
  is_billable_client: z.boolean().optional(),
  contact_name: z.string().optional(),
  contact_email: z.string().optional(),
  contact_phone: z.string().optional(),
  website: z.string().optional(),
  brand_voice: z.string().optional(),
  manager_id: z.string().nullable().optional(),
  status: z.enum(['active', 'inactive', 'pending', 'onboarding', 'archived']).optional(),
});

const communicationSchema = z.object({
  visibility: z.enum(['internal', 'client']).default('client'),
  message: z.string().min(1),
});

const addChecklistSchema = z.object({
  label: z.string().min(2),
});

companiesRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const query =
      user.role === 'super_admin'
        ? { workspace_id: user.workspace_id }
        : { workspace_id: user.workspace_id, _id: { $in: user.assigned_company_ids } };

    const docs = await CompanyModel.find(query).sort({ created_at: 1 });
    res.json({ companies: docs.map((d) => d.toJSON()) });
  } catch (err) {
    next(err);
  }
});

companiesRouter.post(
  '/',
  requireRole('super_admin', 'company_manager'),
  validateBody(createCompanySchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const body = req.body as z.infer<typeof createCompanySchema>;
      const companyId = `comp-${crypto.randomUUID().slice(0, 8)}`;

      const created = await CompanyModel.create({
        _id: companyId,
        workspace_id: user.workspace_id,
        ...body,
        onboarding_checklist: [
          { id: `chk-${crypto.randomUUID().slice(0, 6)}`, label: 'Brand Kit & Logo Uploaded', completed: false },
          { id: `chk-${crypto.randomUUID().slice(0, 6)}`, label: 'Social Accounts Connected', completed: false },
        ],
      });

      // If created by a company_manager, automatically assign access to them so they don't lose access
      if (user.role === 'company_manager' && !user.assigned_company_ids.includes(companyId)) {
        await UserModel.findByIdAndUpdate(user.id, {
          $addToSet: { assigned_company_ids: companyId },
        });
      }

      await ActivityLogModel.create({
        workspace_id: user.workspace_id,
        client_id: companyId,
        actor_name: user.full_name,
        action: 'Created company workspace',
        entity_type: 'company',
        entity_label: created.name,
      });

      res.status(201).json({ company: created.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.patch(
  '/:id',
  requireRole('super_admin', 'company_manager'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const companyId = String(req.params.id);
      if (!canAccessCompany(user, companyId)) {
        throw new HttpError(403, 'You do not have permission to edit this company.');
      }

      const allowedUpdates = { ...req.body };
      delete allowedUpdates._id;
      delete allowedUpdates.id;
      delete allowedUpdates.workspace_id;

      const updated = await CompanyModel.findOneAndUpdate(
        { _id: companyId, workspace_id: user.workspace_id },
        { $set: allowedUpdates },
        { new: true }
      );
      if (!updated) throw new HttpError(404, 'Company not found.');

      await ActivityLogModel.create({
        workspace_id: user.workspace_id,
        client_id: companyId,
        actor_name: user.full_name,
        action: 'Updated company profile',
        entity_type: 'company',
        entity_label: updated.name,
      });

      res.json({ company: updated.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.delete(
  '/:id',
  requireRole('super_admin'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const deleted = await CompanyModel.findOneAndDelete({
        _id: req.params.id,
        workspace_id: user.workspace_id,
      });
      if (!deleted) throw new HttpError(404, 'Company not found.');

      await ActivityLogModel.create({
        workspace_id: user.workspace_id,
        actor_name: user.full_name,
        action: 'Deleted company workspace',
        entity_type: 'company',
        entity_label: deleted.name,
      });

      res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.get('/:id/communications', async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const companyId = String(req.params.id);
    if (!canAccessCompany(user, companyId)) {
      throw new HttpError(403, 'Access denied for this client workspace.');
    }

    const docs = await CompanyCommunicationModel.find({
      workspace_id: user.workspace_id,
      company_id: companyId,
      ...(user.role === 'client' ? { visibility: 'client' } : {}),
    }).sort({ created_at: -1 });

    res.json({ communications: docs.map((d) => d.toJSON()) });
  } catch (err) {
    next(err);
  }
});

companiesRouter.post(
  '/:id/communications',
  validateBody(communicationSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const companyId = String(req.params.id);
      if (!canAccessCompany(user, companyId)) {
        throw new HttpError(403, 'Access denied for this client workspace.');
      }

      const body = req.body as z.infer<typeof communicationSchema>;
      const visibility = user.role === 'client' ? 'client' : body.visibility;

      const created = await CompanyCommunicationModel.create({
        _id: `comm-${crypto.randomUUID().slice(0, 8)}`,
        workspace_id: user.workspace_id,
        company_id: companyId,
        author_id: user.id,
        author_name: user.full_name,
        author_role: user.role,
        visibility,
        message: body.message.trim(),
      });

      await NotificationModel.create({
        workspace_id: user.workspace_id,
        client_id: companyId,
        route: user.role === 'client' ? 'clients' : 'client_portal',
        title: `New ${visibility === 'client' ? 'client update' : 'internal note'}`,
        description: `${user.full_name}: ${body.message.slice(0, 90)}`,
        type: 'info',
      });

      res.status(201).json({ communication: created.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.post(
  '/:id/checklist',
  requireRole('super_admin', 'company_manager', 'team_member'),
  validateBody(addChecklistSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const companyId = String(req.params.id);
      if (!canAccessCompany(user, companyId)) {
        throw new HttpError(403, 'Access denied for this company.');
      }

      const { label } = req.body as z.infer<typeof addChecklistSchema>;
      const item = {
        id: `chk-${crypto.randomUUID().slice(0, 8)}`,
        label: label.trim(),
        completed: false,
      };
      const updated = await CompanyModel.findOneAndUpdate(
        { _id: companyId, workspace_id: user.workspace_id },
        { $push: { onboarding_checklist: item } },
        { new: true }
      );
      if (!updated) throw new HttpError(404, 'Company not found.');
      res.status(201).json({ company: updated.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

companiesRouter.patch(
  '/:id/checklist/:itemId/toggle',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const companyId = String(req.params.id);
      if (!canAccessCompany(user, companyId)) {
        throw new HttpError(403, 'Access denied for this company.');
      }

      const company = await CompanyModel.findOne({ _id: companyId, workspace_id: user.workspace_id });
      if (!company) throw new HttpError(404, 'Company not found.');

      const item = company.onboarding_checklist.find((entry) => entry.id === req.params.itemId);
      if (!item) throw new HttpError(404, 'Checklist item not found.');

      item.completed = !item.completed;
      item.completed_at = item.completed ? new Date().toISOString() : null;
      item.completed_by = item.completed ? user.full_name : null;
      await company.save();

      res.json({ company: company.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);
