import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { buildCompanyScopedFilter, canAccessCompany, requireRole } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import { CompanyModel } from '../models/Company.js';
import {
  ActivityLogModel,
  AnalyticsPointModel,
  AnnouncementModel,
  ApiLogModel,
  CampaignModel,
  InvoiceModel,
  MonthlyReportModel,
  NotificationModel,
  PublishingJobModel,
  SavedContentIdeaModel,
  SocialAccountModel,
  SupportRequestModel,
  TaskModel,
} from '../models/Operations.js';
import { PostModel } from '../models/Post.js';
import { WorkspaceModel } from '../models/Workspace.js';

export const operationsRouter = Router();
operationsRouter.use(requireAuth);

// -------------------- WORKSPACE --------------------
operationsRouter.patch(
  '/workspace',
  requireRole('super_admin'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const updates: Record<string, unknown> = {};
      if (typeof req.body?.name === 'string' && req.body.name.trim()) {
        updates.name = req.body.name.trim();
      }
      if (typeof req.body?.enable_billing === 'boolean') {
        updates.enable_billing = req.body.enable_billing;
      }
      const ws = await WorkspaceModel.findByIdAndUpdate(user.workspace_id, { $set: updates }, { new: true });
      if (!ws) throw new HttpError(404, 'Workspace not found.');
      res.json({ workspace: ws.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

// -------------------- TASKS (Staff Only) --------------------
const taskCreateSchema = z.object({
  client_id: z.string().min(1),
  title: z.string().min(2),
  description: z.string().optional(),
  assigned_to: z.string().nullable().optional(),
  due_date: z.string().nullable().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  status: z.enum(['todo', 'in_progress', 'review', 'done']).default('todo'),
});

operationsRouter.get(
  '/tasks',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const clientId = typeof req.query.client_id === 'string' ? req.query.client_id : undefined;
      const { filter, forbidden } = buildCompanyScopedFilter(user, clientId, 'client_id');
      if (forbidden) throw new HttpError(403, 'Access denied.');
      const docs = await TaskModel.find(filter).sort({ created_at: -1 });
      res.json({ tasks: docs.map((d) => d.toJSON()) });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/tasks',
  requireRole('super_admin', 'company_manager', 'team_member'),
  validateBody(taskCreateSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const body = req.body as z.infer<typeof taskCreateSchema>;
      if (!canAccessCompany(user, body.client_id)) throw new HttpError(403, 'Access denied.');
      const taskId = `tsk-${crypto.randomUUID().slice(0, 8)}`;
      const created = await TaskModel.create({
        _id: taskId,
        workspace_id: user.workspace_id,
        ...body,
        assigned_by: user.id,
        activity: [
          {
            id: `ta-${crypto.randomUUID().slice(0, 6)}`,
            task_id: taskId,
            actor_name: user.full_name,
            action: 'Created task',
            created_at: new Date().toISOString(),
          },
        ],
      });
      await ActivityLogModel.create({
        workspace_id: user.workspace_id,
        client_id: body.client_id,
        actor_name: user.full_name,
        action: 'Created task',
        entity_type: 'task',
        entity_label: created.title,
      });
      res.status(201).json({ task: created.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.patch(
  '/tasks/:id',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const task = await TaskModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!task) throw new HttpError(404, 'Task not found.');
      if (!canAccessCompany(user, task.client_id)) throw new HttpError(403, 'Access denied.');

      const updates = { ...req.body };
      delete updates._id;
      delete updates.id;
      delete updates.workspace_id;

      const prevStatus = task.status;
      Object.assign(task, updates);
      if (updates.status && updates.status !== prevStatus) {
        task.activity.push({
          id: `ta-${crypto.randomUUID().slice(0, 6)}`,
          task_id: task._id,
          actor_name: user.full_name,
          action: `Changed status from ${prevStatus} to ${updates.status}`,
          created_at: new Date().toISOString(),
        });
      }
      await task.save();
      res.json({ task: task.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/tasks/:id/comments',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const task = await TaskModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!task) throw new HttpError(404, 'Task not found.');
      if (!canAccessCompany(user, task.client_id)) throw new HttpError(403, 'Access denied.');
      const bodyText = String(req.body?.body ?? '').trim();
      if (!bodyText) throw new HttpError(400, 'Comment text is required.');

      task.comments.push({
        id: `tc-${crypto.randomUUID().slice(0, 8)}`,
        task_id: task._id,
        author_id: user.id,
        author_name: user.full_name,
        body: bodyText,
        created_at: new Date().toISOString(),
      });
      await task.save();
      res.status(201).json({ task: task.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.delete(
  '/tasks/:id',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const task = await TaskModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!task) throw new HttpError(404, 'Task not found.');
      if (!canAccessCompany(user, task.client_id)) throw new HttpError(403, 'Access denied.');
      await task.deleteOne();
      res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      next(err);
    }
  }
);

// -------------------- CAMPAIGNS --------------------
operationsRouter.get('/campaigns', async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const clientId = typeof req.query.client_id === 'string' ? req.query.client_id : undefined;
    const { filter, forbidden } = buildCompanyScopedFilter(user, clientId, 'client_id');
    if (forbidden) throw new HttpError(403, 'Access denied.');
    const docs = await CampaignModel.find(filter).sort({ created_at: -1 });
    res.json({ campaigns: docs.map((d) => d.toJSON()) });
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/campaigns',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const clientId = String(req.body?.client_id ?? '');
      if (!canAccessCompany(user, clientId)) throw new HttpError(403, 'Access denied.');
      const created = await CampaignModel.create({
        _id: `cmp-${crypto.randomUUID().slice(0, 8)}`,
        workspace_id: user.workspace_id,
        ...req.body,
      });
      res.status(201).json({ campaign: created.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.patch(
  '/campaigns/:id',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const doc = await CampaignModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!doc) throw new HttpError(404, 'Campaign not found.');
      if (!canAccessCompany(user, doc.client_id)) throw new HttpError(403, 'Access denied.');
      Object.assign(doc, req.body);
      await doc.save();
      res.json({ campaign: doc.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.delete(
  '/campaigns/:id',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const doc = await CampaignModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!doc) throw new HttpError(404, 'Campaign not found.');
      if (!canAccessCompany(user, doc.client_id)) throw new HttpError(403, 'Access denied.');
      await doc.deleteOne();
      res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      next(err);
    }
  }
);

// -------------------- ANALYTICS & REPORTS --------------------
operationsRouter.get('/analytics', async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const clientId = typeof req.query.client_id === 'string' ? req.query.client_id : undefined;
    const { filter, forbidden } = buildCompanyScopedFilter(user, clientId, 'client_id');
    if (forbidden) throw new HttpError(403, 'Access denied.');
    const points = await AnalyticsPointModel.find(filter).sort({ date: 1 });
    res.json({ analytics: points.map((p) => p.toJSON()) });
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/analytics/manual',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const clientId = String(req.body?.client_id ?? '');
      if (!canAccessCompany(user, clientId)) throw new HttpError(403, 'Access denied.');
      const dateStr = String(req.body?.date ?? new Date().toISOString().slice(0, 10));
      const point = await AnalyticsPointModel.create({
        _id: `an-${crypto.randomUUID().slice(0, 8)}`,
        workspace_id: user.workspace_id,
        client_id: clientId,
        date: dateStr,
        label: dateStr.slice(5, 10),
        followers: Number(req.body?.followers ?? 0),
        reach: Number(req.body?.reach ?? 0),
        impressions: Number(req.body?.impressions ?? 0),
        engagement_rate: Number(req.body?.engagement_rate ?? 0),
        likes: Number(req.body?.likes ?? 0),
        comments: Number(req.body?.comments ?? 0),
        shares: Number(req.body?.shares ?? 0),
        saves: Number(req.body?.saves ?? 0),
        video_views: Number(req.body?.video_views ?? 0),
        profile_visits: Number(req.body?.profile_visits ?? 0),
        link_clicks: Number(req.body?.link_clicks ?? 0),
        platform: String(req.body?.platform ?? 'instagram'),
        source: 'manual',
        is_demo: false,
      });
      res.status(201).json({ point: point.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.get('/reports', async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const companyId = typeof req.query.company_id === 'string' ? req.query.company_id : undefined;
    const { filter, forbidden } = buildCompanyScopedFilter(user, companyId, 'company_id');
    if (forbidden) throw new HttpError(403, 'Access denied.');
    if (user.role === 'client') {
      filter.visible_to_client = true;
    }
    const reports = await MonthlyReportModel.find(filter).sort({ created_at: -1 });
    res.json({ reports: reports.map((r) => r.toJSON()) });
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/reports',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const companyId = typeof req.body?.company_id === 'string' ? req.body.company_id : null;
      if (companyId && !canAccessCompany(user, companyId)) throw new HttpError(403, 'Access denied.');
      const report = await MonthlyReportModel.create({
        _id: `rep-${crypto.randomUUID().slice(0, 8)}`,
        workspace_id: user.workspace_id,
        company_id: companyId,
        title: String(req.body?.title ?? 'Monthly Performance Report'),
        period_start: String(req.body?.period_start ?? ''),
        period_end: String(req.body?.period_end ?? ''),
        summary_json: req.body?.summary_json ?? {},
        visible_to_client: Boolean(req.body?.visible_to_client ?? true),
        generated_by_name: user.full_name,
      });
      if (companyId && report.visible_to_client) {
        await NotificationModel.create({
          workspace_id: user.workspace_id,
          client_id: companyId,
          route: 'client_portal',
          title: `Monthly Report Ready: ${report.title}`,
          description: `Generated by ${user.full_name}`,
          type: 'success',
        });
      }
      res.status(201).json({ report: report.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

// -------------------- BILLING & INVOICES --------------------
operationsRouter.get('/billing', async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const companyId = typeof req.query.company_id === 'string' ? req.query.company_id : undefined;
    const { filter, forbidden } = buildCompanyScopedFilter(user, companyId, 'company_id');
    if (forbidden) throw new HttpError(403, 'Access denied.');
    const docs = await InvoiceModel.find(filter).sort({ issue_date: -1 });
    res.json({ invoices: docs.map((d) => d.toJSON()) });
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/billing',
  requireRole('super_admin', 'company_manager'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const companyId = String(req.body?.company_id ?? '');
      if (!canAccessCompany(user, companyId)) throw new HttpError(403, 'Access denied.');
      const invoice = await InvoiceModel.create({
        _id: `inv-${crypto.randomUUID().slice(0, 8)}`,
        workspace_id: user.workspace_id,
        ...req.body,
      });
      res.status(201).json({ invoice: invoice.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.patch(
  '/billing/:id',
  requireRole('super_admin', 'company_manager'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const doc = await InvoiceModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!doc) throw new HttpError(404, 'Invoice not found.');
      if (!canAccessCompany(user, doc.company_id)) throw new HttpError(403, 'Access denied.');
      Object.assign(doc, req.body);
      await doc.save();
      res.json({ invoice: doc.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/billing/:id/payments',
  requireRole('super_admin', 'company_manager'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const invoice = await InvoiceModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!invoice) throw new HttpError(404, 'Invoice not found.');
      if (!canAccessCompany(user, invoice.company_id)) throw new HttpError(403, 'Access denied.');

      const amount = Number(req.body?.amount ?? 0);
      if (amount <= 0) throw new HttpError(400, 'Payment amount must be greater than zero.');

      const paidAt = new Date().toISOString();
      invoice.payments.push({
        id: `pay-${crypto.randomUUID().slice(0, 8)}`,
        workspace_id: user.workspace_id,
        invoice_id: invoice._id,
        amount,
        currency: invoice.currency,
        method: String(req.body?.method ?? 'Bank Transfer'),
        reference: String(req.body?.reference ?? ''),
        notes: String(req.body?.notes ?? ''),
        paid_at: paidAt,
      });

      const totalPaid = invoice.payments.reduce((sum, item) => sum + Number(item.amount || 0), 0);
      if (totalPaid >= invoice.amount) {
        invoice.status = 'paid';
        invoice.paid_at = paidAt;
      }
      await invoice.save();
      res.status(201).json({ invoice: invoice.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.delete(
  '/billing/:id',
  requireRole('super_admin'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const deleted = await InvoiceModel.findOneAndDelete({
        _id: req.params.id,
        workspace_id: user.workspace_id,
      });
      if (!deleted) throw new HttpError(404, 'Invoice not found.');
      res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      next(err);
    }
  }
);

// -------------------- NOTIFICATIONS, SUPPORT, ANNOUNCEMENTS, IDEAS --------------------
operationsRouter.patch('/notifications/:id/read', async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const doc = await NotificationModel.findOneAndUpdate(
      { _id: req.params.id, workspace_id: user.workspace_id },
      { $set: { read: true } },
      { new: true }
    );
    if (!doc) throw new HttpError(404, 'Notification not found.');
    res.json({ notification: doc.toJSON() });
  } catch (err) {
    next(err);
  }
});

operationsRouter.post('/notifications/read-all', async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    await NotificationModel.updateMany({ workspace_id: user.workspace_id }, { $set: { read: true } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

operationsRouter.post('/support', async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const companyId = typeof req.body?.company_id === 'string' ? req.body.company_id : null;
    if (companyId && !canAccessCompany(user, companyId)) throw new HttpError(403, 'Access denied.');
    const created = await SupportRequestModel.create({
      _id: `sup-${crypto.randomUUID().slice(0, 8)}`,
      workspace_id: user.workspace_id,
      company_id: companyId,
      submitted_by_id: user.id,
      submitted_by_name: user.full_name,
      subject: String(req.body?.subject ?? 'Support Request'),
      description: String(req.body?.description ?? ''),
      priority: req.body?.priority ?? 'medium',
      status: 'open',
    });
    res.status(201).json({ request: created.toJSON() });
  } catch (err) {
    next(err);
  }
});

operationsRouter.patch(
  '/support/:id',
  requireRole('super_admin', 'company_manager'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const updated = await SupportRequestModel.findOneAndUpdate(
        { _id: req.params.id, workspace_id: user.workspace_id },
        { $set: req.body },
        { new: true }
      );
      if (!updated) throw new HttpError(404, 'Support request not found.');
      res.json({ request: updated.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/announcements',
  requireRole('super_admin', 'company_manager'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const created = await AnnouncementModel.create({
        _id: `ann-${crypto.randomUUID().slice(0, 8)}`,
        workspace_id: user.workspace_id,
        company_id: req.body?.company_id ?? null,
        title: String(req.body?.title ?? ''),
        message: String(req.body?.message ?? ''),
        priority: req.body?.priority ?? 'medium',
        created_by_name: user.full_name,
      });
      res.status(201).json({ announcement: created.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.delete(
  '/announcements/:id',
  requireRole('super_admin'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      await AnnouncementModel.findOneAndDelete({ _id: req.params.id, workspace_id: user.workspace_id });
      res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/ideas',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const companyId = String(req.body?.company_id ?? '');
      if (!canAccessCompany(user, companyId)) throw new HttpError(403, 'Access denied.');
      const idea = await SavedContentIdeaModel.create({
        _id: `idea-${crypto.randomUUID().slice(0, 8)}`,
        workspace_id: user.workspace_id,
        ...req.body,
      });
      res.status(201).json({ idea: idea.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.delete(
  '/ideas/:id',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const idea = await SavedContentIdeaModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!idea) throw new HttpError(404, 'Idea not found.');
      if (!canAccessCompany(user, idea.company_id)) throw new HttpError(403, 'Access denied.');
      await idea.deleteOne();
      res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      next(err);
    }
  }
);

// -------------------- SOCIAL ACCOUNTS & PUBLISHING JOBS --------------------
operationsRouter.post(
  '/social/accounts',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const clientId = String(req.body?.client_id ?? '');
      if (!canAccessCompany(user, clientId)) throw new HttpError(403, 'Access denied.');
      const account = await SocialAccountModel.create({
        _id: `acc-${crypto.randomUUID().slice(0, 8)}`,
        workspace_id: user.workspace_id,
        ...req.body,
        last_synced_at: new Date().toISOString(),
      });
      res.status(201).json({ account: account.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.patch(
  '/social/accounts/:id',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const acc = await SocialAccountModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!acc) throw new HttpError(404, 'Social account not found.');
      if (!canAccessCompany(user, acc.client_id)) throw new HttpError(403, 'Access denied.');
      Object.assign(acc, req.body);
      await acc.save();
      res.json({ account: acc.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.delete(
  '/social/accounts/:id',
  requireRole('super_admin', 'company_manager'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const acc = await SocialAccountModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!acc) throw new HttpError(404, 'Social account not found.');
      if (!canAccessCompany(user, acc.client_id)) throw new HttpError(403, 'Access denied.');
      await acc.deleteOne();
      res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/social/publish',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const postId = String(req.body?.post_id ?? '');
      const post = await PostModel.findOne({ _id: postId, workspace_id: user.workspace_id });
      if (!post) throw new HttpError(404, 'Post not found.');
      if (!canAccessCompany(user, post.client_id)) throw new HttpError(403, 'Access denied.');

      if (
        post.requires_client_approval &&
        post.status !== 'approved' &&
        post.status !== 'ready_to_publish' &&
        post.status !== 'scheduled'
      ) {
        throw new HttpError(400, 'Client approval must be granted before publishing.');
      }

      // Check whether real platform OAuth connection exists
      const connectedAccount = await SocialAccountModel.findOne({
        workspace_id: user.workspace_id,
        client_id: post.client_id,
        platform: { $in: post.platforms },
        connection_status: 'connected',
        oauth_configured: true,
      });

      if (!connectedAccount) {
        await ApiLogModel.create({
          workspace_id: user.workspace_id,
          client_id: post.client_id,
          platform: post.platforms[0] ?? 'instagram',
          action: 'publish',
          status: 'warning',
          message: 'Direct publishing requires an official OAuth-connected account. Marked as manual handoff.',
        });

        await PublishingJobModel.create({
          _id: `job-${crypto.randomUUID().slice(0, 8)}`,
          workspace_id: user.workspace_id,
          client_id: post.client_id,
          post_id: post._id,
          platforms: post.platforms,
          scheduled_for: post.scheduled_at ?? new Date().toISOString(),
          timezone: post.timezone,
          status: 'failed',
          idempotency_key: `${post._id}-${Date.now()}`,
          attempts: 1,
          error_message:
            'Official platform OAuth credentials not connected. Publish manually from exported media and mark published if posted externally.',
        });

        res.json({
          published: false,
          requiresManualPublish: true,
          message:
            'Official OAuth credentials are not connected for this platform. Never claiming false publication.',
        });
        return;
      }

      res.json({ published: false, message: 'Live OAuth connector endpoint ready.' });
    } catch (err) {
      next(err);
    }
  }
);

// -------------------- AI CONTENT IDEAS (Single AI Feature) --------------------
operationsRouter.post(
  '/ai/ideas',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const companyId = String(req.body?.company_id ?? '');
      const promptText = String(req.body?.prompt ?? '').trim();
      const platform = String(req.body?.platform ?? 'instagram');

      if (!promptText) throw new HttpError(400, 'Please enter a topic or request.');
      if (companyId && !canAccessCompany(user, companyId)) {
        throw new HttpError(403, 'Access denied for this company.');
      }

      const company = companyId
        ? await CompanyModel.findOne({ _id: companyId, workspace_id: user.workspace_id })
        : null;

      if (!env.geminiApiKey) {
        res.status(503).json({
          error:
            'AI Content Ideas requires GEMINI_API_KEY configured on the backend server (.env).',
        });
        return;
      }

      const systemContext = company
        ? `Company: ${company.name}\nIndustry: ${company.industry}\nLocation: ${company.location}\nDescription: ${company.description}\nTarget Audience: ${company.target_audience}\nBrand Voice: ${company.brand_voice}\nCompliance/Guidelines: ${company.brand_guidelines}`
        : 'Multi-company social media agency';

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
        env.geminiApiKey
      )}`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `${systemContext}\n\nPlatform: ${platform}\nRequest: ${promptText}\n\nGenerate 6 practical, compliant social media post ideas as concise bullet points with a title and short description for each.`,
                },
              ],
            },
          ],
        }),
      });

      if (!response.ok) {
        const errBody = await response.text();
        res.status(502).json({
          error: `Gemini API returned ${response.status}: ${errBody.slice(0, 200)}`,
        });
        return;
      }

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text =
        data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('\n').trim() || '';

      res.json({ text });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.get('/ai-ideas/status', (_req, res) => {
  res.json({ configured: Boolean(env.geminiApiKey) });
});

operationsRouter.post(
  '/ai-ideas',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const topic = String(req.body?.topic ?? '').trim();
      const platform = String(req.body?.platform ?? 'instagram');
      const count = Math.min(10, Math.max(3, Number(req.body?.count ?? 6)));
      const profile = (req.body?.companyProfile ?? {}) as Record<string, unknown>;

      if (!topic) {
        throw new HttpError(400, 'Please enter a topic or campaign prompt.');
      }

      if (!env.geminiApiKey) {
        res.status(503).json({
          configured: false,
          error: 'GEMINI_API_KEY is missing on the Express backend (.env).',
        });
        return;
      }

      const instruction = `Company: ${String(profile.name ?? 'Agency Client')}\nIndustry: ${String(profile.industry ?? '')}\nLocation: ${String(profile.location ?? '')}\nDescription: ${String(profile.description ?? '')}\nTone: ${String(profile.tone ?? 'Professional')}\nGenerate strictly valid JSON array of ${count} social media post ideas for ${platform} about "${topic}". Each item must have keys: "title", "description", "format". Return ONLY JSON.`;

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
        env.geminiApiKey
      )}`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: instruction }] }],
        }),
      });

      if (!response.ok) {
        const errBody = await response.text();
        res.status(502).json({
          configured: true,
          error: `Gemini API returned ${response.status}: ${errBody.slice(0, 200)}`,
        });
        return;
      }

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText =
        data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('\n').trim() || '[]';
      const cleanedJson = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      let ideas: Array<{ title?: string; description?: string; format?: string }> = [];
      try {
        const parsed = JSON.parse(cleanedJson);
        if (Array.isArray(parsed)) ideas = parsed;
      } catch {
        ideas = [
          {
            title: `${platform} Idea: ${topic}`,
            description: rawText,
            format: 'Feed Post',
          },
        ];
      }

      res.json({ configured: true, ideas });
    } catch (err) {
      next(err);
    }
  }
);
