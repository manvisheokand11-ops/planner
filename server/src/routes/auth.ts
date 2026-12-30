import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { ensureFirebaseAuthUser, verifyFirebaseIdToken } from '../config/firebase.js';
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

const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

const loginSchema = z.object({
  email: z.string().min(2).optional(),
  identifier: z.string().min(2).optional(),
  password: z.string().min(1),
});

const setupSuperAdminSchema = z
  .object({
    email: z.string().email('Enter a valid email address.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(
        strongPasswordRegex,
        'Password must include uppercase, lowercase, and at least one number.'
      ),
    confirmPassword: z.string().min(8, 'Please confirm your password.'),
    full_name: z.string().min(2).optional(),
    username: z.string().min(3).optional(),
    firebaseIdToken: z.string().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  full_name: z.string().min(2).optional(),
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

authRouter.get('/setup-status', async (_req, res, next) => {
  try {
    await ensureSeedData();
    const adminExists = Boolean(await UserModel.exists({ role: 'super_admin' }));
    res.json({ needsSetup: !adminExists });
  } catch (err) {
    next(err);
  }
});

authRouter.post(
  '/setup-super-admin',
  authRateLimiter,
  validateBody(setupSuperAdminSchema),
  async (req, res, next) => {
    try {
      await ensureSeedData();
      const existingSuperAdmin = await UserModel.exists({ role: 'super_admin' });
      if (existingSuperAdmin) {
        throw new HttpError(
          403,
          'Super Admin account already exists. Only one Super Admin registration is permitted.'
        );
      }

      const body = req.body as z.infer<typeof setupSuperAdminSchema>;
      const normalizedEmail = body.email.trim().toLowerCase();
      const normalizedUsername = (body.username || 'manvi_admin').trim().toLowerCase();
      const fullName = (body.full_name || 'Manvi').trim() || 'Manvi';

      const emailConflict = await UserModel.findOne({ email: normalizedEmail });
      if (emailConflict) {
        throw new HttpError(409, 'An account with this email already exists.');
      }

      const usernameConflict = await UserModel.findOne({ username: normalizedUsername });
      if (usernameConflict) {
        throw new HttpError(409, 'This username is already taken.');
      }

      let firebaseUid: string | null = null;
      if (body.firebaseIdToken) {
        try {
          const decoded = await verifyFirebaseIdToken(body.firebaseIdToken, 'ws-atelier-main');
          firebaseUid = decoded.uid;
        } catch {
          // Fallback to Admin SDK create/update below
        }
      }

      if (!firebaseUid) {
        const fbRes = await ensureFirebaseAuthUser({
          email: normalizedEmail,
          password: body.password,
          displayName: fullName,
          workspaceId: 'ws-atelier-main',
        });
        firebaseUid = fbRes?.uid ?? null;
      }

      const passwordHash = await bcrypt.hash(body.password, 10);
      const adminId = 'usr-super-admin';

      const adminDoc = await UserModel.create({
        _id: adminId,
        workspace_id: 'ws-atelier-main',
        email: normalizedEmail,
        username: normalizedUsername,
        passwordHash,
        full_name: fullName,
        role: 'super_admin',
        assigned_company_ids: [],
        status: 'active',
        created_by_admin: false,
        firebase_uid: firebaseUid,
        job_title: 'Super Admin',
        timezone: 'Asia/Kolkata',
        last_active_at: new Date().toISOString(),
      });

      await WorkspaceModel.findByIdAndUpdate('ws-atelier-main', {
        $set: { owner_id: adminId },
      });
      await CompanyModel.updateMany(
        { workspace_id: 'ws-atelier-main', manager_id: { $in: ['', null] } },
        { $set: { manager_id: adminId } }
      );
      await PostModel.updateMany(
        { workspace_id: 'ws-atelier-main', author_id: { $in: ['', null] } },
        { $set: { author_id: adminId } }
      );
      await TaskModel.updateMany(
        { workspace_id: 'ws-atelier-main', assigned_by: { $in: ['', null] } },
        { $set: { assigned_by: adminId } }
      );

      await ActivityLogModel.create({
        workspace_id: 'ws-atelier-main',
        actor_name: fullName,
        action: 'Completed initial Super Admin setup',
        entity_type: 'team',
        entity_label: `${fullName} (@${normalizedUsername})`,
      });

      const token = signAuthToken({
        id: adminDoc._id,
        workspace_id: adminDoc.workspace_id,
        role: adminDoc.role,
      });

      res.status(201).json({
        token,
        user: adminDoc.toJSON(),
        needsSetup: false,
      });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post('/login', authRateLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    await ensureSeedData();
    const body = req.body as z.infer<typeof loginSchema>;
    const rawIdentifier = (body.identifier || body.email || '').trim().toLowerCase();
    if (!rawIdentifier) {
      throw new HttpError(400, 'Please enter your email or username.');
    }

    const query = rawIdentifier.includes('@')
      ? { email: rawIdentifier }
      : { username: rawIdentifier };
    const userDoc = await UserModel.findOne(query).select('+passwordHash');
    if (!userDoc) {
      throw new HttpError(401, 'Invalid email/username or password.');
    }
    if (userDoc.status === 'deactivated') {
      throw new HttpError(403, 'Account is deactivated. Contact your Super Admin.');
    }

    const valid = await bcrypt.compare(body.password, userDoc.passwordHash);
    if (!valid) {
      throw new HttpError(401, 'Invalid email/username or password.');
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
    const { email, password, full_name } = req.body as z.infer<typeof registerSchema>;
    const normalizedEmail = email.toLowerCase();

    const existing = await UserModel.findOne({ email: normalizedEmail });
    if (!existing) {
      throw new HttpError(
        403,
        'Account registration is invitation-only. Ask Super Admin Manvi to create or invite your account first.'
      );
    }

    if (existing.status === 'deactivated') {
      throw new HttpError(403, 'This account is deactivated. Contact your Super Admin.');
    }

    if (existing.status !== 'invited') {
      throw new HttpError(409, 'This account is already active. Please sign in with your password.');
    }

    existing.passwordHash = await bcrypt.hash(password, 10);
    if (full_name?.trim()) {
      existing.full_name = full_name.trim();
    }
    existing.status = 'active';
    existing.resetTokenHash = null;
    existing.resetTokenExpiresAt = null;
    existing.last_active_at = new Date().toISOString();
    await existing.save();

    const token = signAuthToken({
      id: existing._id,
      workspace_id: existing.workspace_id,
      role: existing.role,
    });

    res.status(200).json({
      token,
      user: existing.toJSON(),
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

      const userDoc = await UserModel.findOne({ email });
      if (!userDoc) {
        throw new HttpError(
          403,
          `No authorized PLANNER account found for ${email}. Ask Super Admin Manvi to create or invite your account first.`
        );
      }

      if (userDoc.status === 'deactivated') {
        throw new HttpError(403, 'Account is deactivated. Contact your Super Admin.');
      }

      userDoc.last_active_at = new Date().toISOString();
      if (userDoc.status === 'invited') userDoc.status = 'active';
      if (!userDoc.avatar_url && decoded.picture) userDoc.avatar_url = decoded.picture;
      await userDoc.save();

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
    if (userDoc.status === 'invited') {
      userDoc.status = 'active';
    }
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
    if (newPassword.length < 8) {
      throw new HttpError(400, 'Password must be at least 8 characters.');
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
