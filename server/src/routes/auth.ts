import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { verifyFirebaseIdToken } from '../config/firebase.js';
import { requireAuth, signAuthToken, type AuthenticatedRequest } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { authRateLimiter } from '../middleware/security.js';
import { validateBody } from '../middleware/validate.js';
import { CompanyCommunicationModel, CompanyModel } from '../models/Company.js';
import {
  ActivityLogModel,
  AnalyticsPointModel,
  AnnouncementModel,
  CampaignModel,
  HashtagCollectionModel,
  InvoiceModel,
  MediaAssetModel,
  MediaFolderModel,
  MonthlyReportModel,
  NotificationModel,
  PublishingJobModel,
  SavedCaptionModel,
  SavedContentIdeaModel,
  SocialAccountModel,
  SupportRequestModel,
  TaskModel,
  ApiLogModel,
} from '../models/Operations.js';
import { PostModel, PostTemplateModel } from '../models/Post.js';
import { UserModel } from '../models/User.js';
import { WorkspaceModel } from '../models/Workspace.js';
import { ensureSeedData } from '../seed/seedDemo.js';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  full_name: z.string().min(2),
  workspace_name: z.string().min(2).optional(),
  role: z.enum(['super_admin', 'company_manager', 'team_member', 'client']).optional(),
});

const forgotSchema = z.object({
  email: z.string().email(),
});

const resetSchema = z.object({
  token: z.string().min(8),
  password: z.string().min(8, 'New password must be at least 8 characters.'),
});

const profileUpdateSchema = z.object({
  full_name: z.string().min(2).optional(),
  job_title: z.string().optional(),
  timezone: z.string().optional(),
  avatar_url: z.string().nullable().optional(),
});

authRouter.post('/login', authRateLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    await ensureSeedData();
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const userDoc = await UserModel.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    if (!userDoc) {
      throw new HttpError(401, 'Invalid email or password.');
    }
    if (userDoc.status === 'deactivated') {
      throw new HttpError(403, 'Account is deactivated. Contact your Super Admin.');
    }

    const valid = await bcrypt.compare(password, userDoc.passwordHash);
    if (!valid) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    userDoc.last_active_at = new Date().toISOString();
    if (userDoc.status === 'invited') {
      userDoc.status = 'active';
    }
    await userDoc.save();

    const token = signAuthToken({
      id: userDoc._id,
      workspace_id: userDoc.workspace_id,
      role: userDoc.role,
    });

    res.json({
      token,
      user: userDoc.toJSON(),
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/register', authRateLimiter, validateBody(registerSchema), async (req, res, next) => {
  try {
    await ensureSeedData();
    const { email, password, full_name, workspace_name } = req.body as z.infer<typeof registerSchema>;
    const normalizedEmail = email.toLowerCase();

    const existing = await UserModel.findOne({ email: normalizedEmail });
    if (existing) {
      throw new HttpError(409, 'An account with this email already exists.');
    }

    // Check if workspace signup creates an isolated tenant workspace owned by this agency admin
    const existingCount = await UserModel.countDocuments();
    const passwordHash = await bcrypt.hash(password, 10);
    const workspaceId = existingCount === 0 ? 'ws-atelier-main' : `ws-${crypto.randomUUID().slice(0, 8)}`;
    const userId = `usr-${crypto.randomUUID().slice(0, 10)}`;

    await WorkspaceModel.create({
      _id: workspaceId,
      name: workspace_name?.trim() || `${full_name.trim()} Workspace`,
      slug: (workspace_name?.trim() || full_name).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      owner_id: userId,
      plan: 'Multi-Company Pro',
      enable_billing: true,
    });

    const userDoc = await UserModel.create({
      _id: userId,
      workspace_id: workspaceId,
      email: normalizedEmail,
      passwordHash,
      full_name: full_name.trim(),
      role: 'super_admin',
      assigned_company_ids: [],
      status: 'active',
      job_title: 'Agency Owner',
      timezone: 'UTC',
      last_active_at: new Date().toISOString(),
    });

    const token = signAuthToken({
      id: userDoc._id,
      workspace_id: userDoc.workspace_id,
      role: userDoc.role,
    });

    res.status(201).json({
      token,
      user: userDoc.toJSON(),
    });
  } catch (err) {
    next(err);
  }
});

const firebaseLoginSchema = z.object({
  idToken: z.string().min(10, 'Valid Firebase ID token is required.'),
  workspaceId: z.string().optional(),
});

authRouter.post(
  '/firebase',
  authRateLimiter,
  validateBody(firebaseLoginSchema),
  async (req, res, next) => {
    try {
      await ensureSeedData();
      const { idToken, workspaceId } = req.body as z.infer<typeof firebaseLoginSchema>;
      const decoded = await verifyFirebaseIdToken(idToken, workspaceId || 'ws-atelier-main');

      const email = decoded.email?.toLowerCase();
      if (!email) {
        throw new HttpError(400, 'Firebase account does not expose a verified email address.');
      }

      let userDoc = await UserModel.findOne({ email });
      if (userDoc) {
        if (userDoc.status === 'deactivated') {
          throw new HttpError(403, 'Account is deactivated. Contact your Super Admin.');
        }
        userDoc.last_active_at = new Date().toISOString();
        if (userDoc.status === 'invited') userDoc.status = 'active';
        if (!userDoc.avatar_url && decoded.picture) userDoc.avatar_url = decoded.picture;
        await userDoc.save();
      } else {
        const wsId = `ws-${crypto.randomUUID().slice(0, 8)}`;
        const userId = `usr-${crypto.randomUUID().slice(0, 10)}`;
        const displayName = decoded.name || email.split('@')[0];

        await WorkspaceModel.create({
          _id: wsId,
          name: `${displayName} Workspace`,
          slug: displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          owner_id: userId,
          plan: 'Multi-Company Pro',
          enable_billing: true,
        });

        userDoc = await UserModel.create({
          _id: userId,
          workspace_id: wsId,
          email,
          passwordHash: await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10),
          full_name: displayName,
          role: 'super_admin',
          assigned_company_ids: [],
          status: 'active',
          avatar_url: decoded.picture || null,
          job_title: 'Agency Owner',
          timezone: 'UTC',
          last_active_at: new Date().toISOString(),
        });
      }

      const token = signAuthToken({
        id: userDoc._id,
        workspace_id: userDoc.workspace_id,
        role: userDoc.role,
      });

      res.json({
        token,
        user: userDoc.toJSON(),
        firebaseUid: decoded.uid,
      });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post('/forgot-password', authRateLimiter, validateBody(forgotSchema), async (req, res, next) => {
  try {
    const { email } = req.body as z.infer<typeof forgotSchema>;
    const userDoc = await UserModel.findOne({ email: email.toLowerCase() });
    if (!userDoc) {
      // Do not leak user existence
      res.json({
        message: 'If an account matches this email, password reset instructions have been issued.',
      });
      return;
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const resetTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    userDoc.resetTokenHash = resetTokenHash;
    userDoc.resetTokenExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await userDoc.save();

    res.json({
      message: 'Password reset token generated cleanly.',
      // Returned in non-production or direct self-service API testing when SMTP is not configured
      reset_token_preview: process.env.NODE_ENV === 'production' ? undefined : rawToken,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/reset-password', authRateLimiter, validateBody(resetSchema), async (req, res, next) => {
  try {
    const { token, password } = req.body as z.infer<typeof resetSchema>;
    const resetTokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const userDoc = await UserModel.findOne({
      resetTokenHash,
      resetTokenExpiresAt: { $gt: new Date() },
    }).select('+resetTokenHash +resetTokenExpiresAt');

    if (!userDoc) {
      throw new HttpError(400, 'Reset token is invalid or has expired.');
    }

    userDoc.passwordHash = await bcrypt.hash(password, 10);
    userDoc.resetTokenHash = null;
    userDoc.resetTokenExpiresAt = null;
    await userDoc.save();

    res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

authRouter.post('/change-password', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const newPassword = String(req.body?.password ?? '');
    if (newPassword.length < 6) {
      throw new HttpError(400, 'Password must be at least 6 characters.');
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await UserModel.findByIdAndUpdate(user.id, { $set: { passwordHash } });
    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

authRouter.patch(
  '/profile',
  requireAuth,
  validateBody(profileUpdateSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const updates = req.body as z.infer<typeof profileUpdateSchema>;
      const updated = await UserModel.findByIdAndUpdate(
        user.id,
        {
          ...(updates.full_name ? { full_name: updates.full_name.trim() } : {}),
          ...(updates.job_title !== undefined ? { job_title: updates.job_title } : {}),
          ...(updates.timezone ? { timezone: updates.timezone } : {}),
          ...(updates.avatar_url !== undefined ? { avatar_url: updates.avatar_url } : {}),
        },
        { new: true }
      );
      if (!updated) throw new HttpError(404, 'User not found.');
      res.json({ user: updated.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/bootstrap
 * Hydrates the React workspace state strictly scoped to the authenticated user's
 * role and assigned_company_ids. Zero cross-client leakage.
 */
authRouter.get('/bootstrap', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const wsId = user.workspace_id;
    const isAdmin = user.role === 'super_admin';
    const isClient = user.role === 'client';
    const allowedIds = user.assigned_company_ids;

    const companyQuery = isAdmin
      ? { workspace_id: wsId }
      : { workspace_id: wsId, _id: { $in: allowedIds } };

    const clientIdScopedQuery = isAdmin
      ? { workspace_id: wsId }
      : { workspace_id: wsId, client_id: { $in: allowedIds } };

    const companyIdScopedQuery = isAdmin
      ? { workspace_id: wsId }
      : { workspace_id: wsId, company_id: { $in: allowedIds } };

    const [
      workspaces,
      clients,
      companyCommunications,
      socialAccounts,
      mediaFolders,
      mediaAssets,
      savedCaptions,
      hashtagCollections,
      campaigns,
      posts,
      postTemplates,
      publishingJobs,
      apiLogs,
      analyticsSeries,
      monthlyReports,
      teamMembers,
      tasks,
      notifications,
      activityLogs,
      supportRequests,
      announcements,
      savedContentIdeas,
      invoices,
    ] = await Promise.all([
      WorkspaceModel.find({ _id: wsId }),
      CompanyModel.find(companyQuery).sort({ created_at: 1 }),
      CompanyCommunicationModel.find({
        ...companyIdScopedQuery,
        ...(isClient ? { visibility: 'client' } : {}),
      }).sort({ created_at: -1 }),
      SocialAccountModel.find(clientIdScopedQuery).sort({ created_at: 1 }),
      MediaFolderModel.find(clientIdScopedQuery).sort({ created_at: 1 }),
      MediaAssetModel.find(clientIdScopedQuery).sort({ created_at: -1 }),
      SavedCaptionModel.find(clientIdScopedQuery).sort({ created_at: -1 }),
      HashtagCollectionModel.find(clientIdScopedQuery).sort({ created_at: -1 }),
      CampaignModel.find(clientIdScopedQuery).sort({ created_at: -1 }),
      PostModel.find(clientIdScopedQuery).sort({ created_at: -1 }),
      PostTemplateModel.find(clientIdScopedQuery).sort({ created_at: -1 }),
      PublishingJobModel.find(clientIdScopedQuery).sort({ scheduled_for: 1 }),
      isClient ? Promise.resolve([]) : ApiLogModel.find(clientIdScopedQuery).sort({ created_at: -1 }).limit(80),
      AnalyticsPointModel.find(clientIdScopedQuery).sort({ date: 1 }),
      MonthlyReportModel.find({
        ...companyIdScopedQuery,
        ...(isClient ? { visible_to_client: true } : {}),
      }).sort({ created_at: -1 }),
      isClient
        ? UserModel.find({
            workspace_id: wsId,
            role: { $in: ['super_admin', 'company_manager'] },
            status: 'active',
          })
        : UserModel.find({ workspace_id: wsId }).sort({ created_at: 1 }),
      TaskModel.find(
        isClient
          ? { _id: '__none__' }
          : clientIdScopedQuery
      ).sort({ created_at: -1 }),
      NotificationModel.find(
        isAdmin
          ? { workspace_id: wsId }
          : {
              workspace_id: wsId,
              $or: [{ client_id: { $in: allowedIds } }, { client_id: null }],
            }
      ).sort({ created_at: -1 }).limit(60),
      isClient
        ? Promise.resolve([])
        : ActivityLogModel.find(clientIdScopedQuery).sort({ created_at: -1 }).limit(60),
      SupportRequestModel.find(
        isAdmin
          ? { workspace_id: wsId }
          : {
              workspace_id: wsId,
              $or: [{ submitted_by_id: user.id }, { company_id: { $in: allowedIds } }],
            }
      ).sort({ created_at: -1 }),
      AnnouncementModel.find(
        isAdmin
          ? { workspace_id: wsId }
          : {
              workspace_id: wsId,
              $or: [{ company_id: null }, { company_id: { $in: allowedIds } }],
            }
      ).sort({ created_at: -1 }),
      isClient
        ? Promise.resolve([])
        : SavedContentIdeaModel.find(companyIdScopedQuery).sort({ created_at: -1 }),
      InvoiceModel.find(companyIdScopedQuery).sort({ issue_date: -1 }),
    ]);

    res.json({
      user,
      workspaces: workspaces.map((d) => d.toJSON()),
      clients: clients.map((d) => d.toJSON()),
      companyCommunications: companyCommunications.map((d) => d.toJSON()),
      socialAccounts: socialAccounts.map((d) => d.toJSON()),
      mediaFolders: mediaFolders.map((d) => d.toJSON()),
      mediaAssets: mediaAssets.map((d) => d.toJSON()),
      savedCaptions: savedCaptions.map((d) => d.toJSON()),
      hashtagCollections: hashtagCollections.map((d) => d.toJSON()),
      campaigns: campaigns.map((d) => d.toJSON()),
      posts: posts.map((d) => d.toJSON()),
      postTemplates: postTemplates.map((d) => d.toJSON()),
      publishingJobs: publishingJobs.map((d) => d.toJSON()),
      apiLogs: apiLogs.map((d) => d.toJSON()),
      analyticsSeries: analyticsSeries.map((d) => d.toJSON()),
      monthlyReports: monthlyReports.map((d) => d.toJSON()),
      teamMembers: teamMembers.map((d) => d.toJSON()),
      tasks: tasks.map((d) => d.toJSON()),
      notifications: notifications.map((d) => d.toJSON()),
      activityLogs: activityLogs.map((d) => d.toJSON()),
      supportRequests: supportRequests.map((d) => d.toJSON()),
      announcements: announcements.map((d) => d.toJSON()),
      savedContentIdeas: savedContentIdeas.map((d) => d.toJSON()),
      invoices: invoices.map((d) => d.toJSON()),
    });
  } catch (err) {
    next(err);
  }
});
