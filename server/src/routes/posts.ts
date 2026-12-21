import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { buildCompanyScopedFilter, canAccessCompany, requireRole } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import { ActivityLogModel, NotificationModel } from '../models/Operations.js';
import { PostModel, PostTemplateModel } from '../models/Post.js';

export const postsRouter = Router();
postsRouter.use(requireAuth);

const createPostSchema = z.object({
  client_id: z.string().min(1, 'Please select a company/client for this post.'),
  campaign_id: z.string().nullable().optional(),
  title: z.string().optional(),
  caption: z.string().min(1),
  first_comment: z.string().optional(),
  hashtags: z.array(z.string()).optional(),
  platforms: z.array(z.string()).min(1),
  content_format: z
    .enum(['feed_post', 'carousel', 'reel', 'story', 'short_video', 'document', 'text'])
    .optional(),
  media_urls: z.array(z.string()).optional(),
  media_type: z
    .enum(['image', 'video', 'carousel', 'reel', 'logo', 'banner', 'design', 'document', 'text'])
    .optional(),
  status: z
    .enum([
      'draft',
      'internal_review',
      'pending_approval',
      'changes_requested',
      'rejected',
      'approved',
      'ready_to_publish',
      'scheduled',
      'publishing',
      'published',
      'failed',
      'cancelled',
    ])
    .optional(),
  scheduled_at: z.string().nullable().optional(),
  timezone: z.string().optional(),
  internal_notes: z.string().optional(),
  requires_client_approval: z.boolean().optional(),
});

const reviewPostSchema = z.object({
  decision: z.enum([
    'internal_approved',
    'sent_to_client',
    'approved',
    'changes_requested',
    'rejected',
    'ready_to_publish',
    'commented',
  ]),
  comment: z.string().optional(),
});

const templateSchema = z.object({
  client_id: z.string().nullable().optional(),
  name: z.string().min(2),
  platforms: z.array(z.string()).default(['instagram']),
  content_format: z.string().default('feed_post'),
  caption: z.string().min(1),
  hashtags: z.array(z.string()).default([]),
  first_comment: z.string().default(''),
  media_urls: z.array(z.string()).default([]),
});

postsRouter.get('/templates', async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const query =
      user.role === 'super_admin'
        ? { workspace_id: user.workspace_id }
        : {
            workspace_id: user.workspace_id,
            $or: [{ client_id: null }, { client_id: { $in: user.assigned_company_ids } }],
          };
    const docs = await PostTemplateModel.find(query).sort({ created_at: -1 });
    res.json({ templates: docs.map((d) => d.toJSON()) });
  } catch (err) {
    next(err);
  }
});

postsRouter.post(
  '/templates',
  requireRole('super_admin', 'company_manager', 'team_member'),
  validateBody(templateSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const body = req.body as z.infer<typeof templateSchema>;
      if (body.client_id && !canAccessCompany(user, body.client_id)) {
        throw new HttpError(403, 'Access denied for this company.');
      }
      const created = await PostTemplateModel.create({
        _id: `tpl-${crypto.randomUUID().slice(0, 8)}`,
        workspace_id: user.workspace_id,
        ...body,
      });
      res.status(201).json({ template: created.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

postsRouter.delete(
  '/templates/:templateId',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const existing = await PostTemplateModel.findOne({
        _id: req.params.templateId,
        workspace_id: user.workspace_id,
      });
      if (!existing) throw new HttpError(404, 'Template not found.');
      if (existing.client_id && !canAccessCompany(user, existing.client_id)) {
        throw new HttpError(403, 'Access denied.');
      }
      await existing.deleteOne();
      res.json({ deleted: true, id: req.params.templateId });
    } catch (err) {
      next(err);
    }
  }
);

postsRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const clientId = typeof req.query.client_id === 'string' ? req.query.client_id : undefined;
    const { filter, forbidden } = buildCompanyScopedFilter(user, clientId, 'client_id');
    if (forbidden) {
      throw new HttpError(403, 'You do not have access to this client workspace.');
    }

    const docs = await PostModel.find(filter).sort({ created_at: -1 });
    res.json({ posts: docs.map((d) => d.toJSON()) });
  } catch (err) {
    next(err);
  }
});

postsRouter.post(
  '/',
  requireRole('super_admin', 'company_manager', 'team_member'),
  validateBody(createPostSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const body = req.body as z.infer<typeof createPostSchema>;
      if (!canAccessCompany(user, body.client_id)) {
        throw new HttpError(403, 'You do not have access to create posts for this company.');
      }

      const nowIso = new Date().toISOString();
      const postId = `post-${crypto.randomUUID().slice(0, 10)}`;
      const initialStatus = body.status ?? 'draft';

      const created = await PostModel.create({
        _id: postId,
        workspace_id: user.workspace_id,
        ...body,
        status: initialStatus,
        author_id: user.id,
        revisions: [
          {
            id: `rev-${crypto.randomUUID().slice(0, 8)}`,
            workspace_id: user.workspace_id,
            post_id: postId,
            version: 1,
            title: body.title ?? null,
            caption: body.caption,
            hashtags: body.hashtags ?? [],
            media_urls: body.media_urls ?? [],
            content_format: body.content_format ?? 'feed_post',
            author_name: user.full_name,
            author_role: user.role,
            comment: 'Initial version saved',
            created_at: nowIso,
          },
        ],
      });

      await ActivityLogModel.create({
        workspace_id: user.workspace_id,
        client_id: body.client_id,
        actor_name: user.full_name,
        action: `Created post (${initialStatus})`,
        entity_type: 'post',
        entity_label: body.title || body.caption.slice(0, 48),
      });

      res.status(201).json({ post: created.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

postsRouter.patch(
  '/:id',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const post = await PostModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!post) throw new HttpError(404, 'Post not found.');
      if (!canAccessCompany(user, post.client_id)) {
        throw new HttpError(403, 'Access denied for this company.');
      }

      const updates = { ...req.body };
      delete updates._id;
      delete updates.id;
      delete updates.workspace_id;

      // Prevent publishing without required client approval
      if (
        (updates.status === 'published' || updates.status === 'ready_to_publish') &&
        post.requires_client_approval &&
        post.status !== 'approved' &&
        post.status !== 'ready_to_publish' &&
        post.status !== 'scheduled' &&
        post.status !== 'published'
      ) {
        throw new HttpError(
          400,
          'Client approval is required before scheduling as ready or publishing this post.'
        );
      }

      // Track revision snapshot when caption/title/media changes
      const captionChanged = typeof updates.caption === 'string' && updates.caption !== post.caption;
      const titleChanged = typeof updates.title === 'string' && updates.title !== post.title;
      if (captionChanged || titleChanged) {
        const nextVersion = (post.revisions?.length ?? 0) + 1;
        post.revisions.push({
          id: `rev-${crypto.randomUUID().slice(0, 8)}`,
          workspace_id: user.workspace_id,
          post_id: post._id,
          version: nextVersion,
          title: updates.title ?? post.title ?? null,
          caption: updates.caption ?? post.caption,
          hashtags: updates.hashtags ?? post.hashtags ?? [],
          media_urls: updates.media_urls ?? post.media_urls ?? [],
          content_format: updates.content_format ?? post.content_format ?? 'feed_post',
          author_name: user.full_name,
          author_role: user.role,
          comment: 'Edited content',
          created_at: new Date().toISOString(),
        });
      }

      Object.assign(post, updates);
      await post.save();

      res.json({ post: post.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

postsRouter.post(
  '/:id/duplicate',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const source = await PostModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!source) throw new HttpError(404, 'Post not found.');
      if (!canAccessCompany(user, source.client_id)) {
        throw new HttpError(403, 'Access denied for this company.');
      }

      const duplicate = await PostModel.create({
        _id: `post-${crypto.randomUUID().slice(0, 10)}`,
        workspace_id: user.workspace_id,
        client_id: source.client_id,
        campaign_id: source.campaign_id,
        title: source.title ? `${source.title} (Copy)` : 'Duplicated Post',
        caption: source.caption,
        first_comment: source.first_comment,
        hashtags: source.hashtags,
        platforms: source.platforms,
        content_format: source.content_format,
        media_urls: source.media_urls,
        media_type: source.media_type,
        status: 'draft',
        timezone: source.timezone,
        author_id: user.id,
        requires_client_approval: source.requires_client_approval,
      });

      res.status(201).json({ post: duplicate.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

postsRouter.post(
  '/:id/submit',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const post = await PostModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!post) throw new HttpError(404, 'Post not found.');
      if (!canAccessCompany(user, post.client_id)) {
        throw new HttpError(403, 'Access denied.');
      }

      const targetStage =
        req.body?.stage === 'internal_review' ? 'internal_review' : 'pending_approval';
      const nowIso = new Date().toISOString();

      post.status = targetStage;
      post.submitted_by_name = user.full_name;
      post.submitted_at = nowIso;
      post.approval_history.push({
        id: `ah-${crypto.randomUUID().slice(0, 8)}`,
        action: targetStage === 'internal_review' ? 'submitted' : 'sent_to_client',
        actor_name: user.full_name,
        actor_role: user.role,
        comment: typeof req.body?.comment === 'string' ? req.body.comment : null,
        version: Math.max(1, post.revisions.length),
        created_at: nowIso,
      });
      await post.save();

      await NotificationModel.create({
        workspace_id: user.workspace_id,
        client_id: post.client_id,
        post_id: post._id,
        route: targetStage === 'pending_approval' ? 'client_portal' : 'approvals',
        title:
          targetStage === 'pending_approval'
            ? `Client approval requested: ${post.title || 'Scheduled Post'}`
            : `Internal review requested: ${post.title || 'Draft Post'}`,
        description: `Submitted by ${user.full_name}`,
        type: 'warning',
      });

      res.json({ post: post.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

postsRouter.post(
  '/:id/review',
  validateBody(reviewPostSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const { decision, comment } = req.body as z.infer<typeof reviewPostSchema>;
      const post = await PostModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!post) throw new HttpError(404, 'Post not found.');
      if (!canAccessCompany(user, post.client_id)) {
        throw new HttpError(403, 'You do not have access to review content for this company.');
      }

      // Enforce clean role separation
      if (
        (decision === 'internal_approved' || decision === 'sent_to_client' || decision === 'ready_to_publish') &&
        user.role === 'client'
      ) {
        throw new HttpError(403, 'Only agency staff can advance internal or publishing readiness stages.');
      }

      const nowIso = new Date().toISOString();
      if (decision === 'internal_approved') post.status = 'pending_approval';
      else if (decision === 'sent_to_client') post.status = 'pending_approval';
      else if (decision === 'approved') post.status = post.scheduled_at ? 'scheduled' : 'approved';
      else if (decision === 'changes_requested') post.status = 'changes_requested';
      else if (decision === 'rejected') post.status = 'rejected';
      else if (decision === 'ready_to_publish') post.status = 'ready_to_publish';

      if (comment?.trim()) {
        post.client_feedback = comment.trim();
      }
      post.reviewed_by_name = user.full_name;
      post.reviewed_at = nowIso;
      post.approval_history.push({
        id: `ah-${crypto.randomUUID().slice(0, 8)}`,
        action: decision,
        actor_name: user.full_name,
        actor_role: user.role,
        comment: comment?.trim() || null,
        version: Math.max(1, post.revisions.length),
        created_at: nowIso,
      });

      await post.save();

      await NotificationModel.create({
        workspace_id: user.workspace_id,
        client_id: post.client_id,
        post_id: post._id,
        route: 'approvals',
        title: `Post ${decision.replace('_', ' ')}: ${post.title || 'Post'}`,
        description: `${user.full_name}${comment ? `: "${comment}"` : ''}`,
        type: decision === 'approved' ? 'success' : decision === 'rejected' ? 'error' : 'warning',
      });

      await ActivityLogModel.create({
        workspace_id: user.workspace_id,
        client_id: post.client_id,
        actor_name: user.full_name,
        action: `Approval decision: ${decision}`,
        entity_type: 'post',
        entity_label: post.title || post.caption.slice(0, 48),
      });

      res.json({ post: post.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

postsRouter.delete(
  '/:id',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const existing = await PostModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!existing) throw new HttpError(404, 'Post not found.');
      if (!canAccessCompany(user, existing.client_id)) {
        throw new HttpError(403, 'Access denied for this company.');
      }

      await existing.deleteOne();
      await ActivityLogModel.create({
        workspace_id: user.workspace_id,
        client_id: existing.client_id,
        actor_name: user.full_name,
        action: 'Deleted post',
        entity_type: 'post',
        entity_label: existing.title || existing.caption.slice(0, 40),
      });

      res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      next(err);
    }
  }
);
