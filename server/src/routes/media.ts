import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  deleteFromCloudinary,
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
} from '../config/cloudinary.js';
import {
  deleteFromFirebaseStorage,
  isFirebaseStorageReady,
  uploadBufferToFirebaseStorage,
} from '../config/firebase.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { buildCompanyScopedFilter, canAccessCompany, requireRole } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import {
  ActivityLogModel,
  HashtagCollectionModel,
  MediaAssetModel,
  MediaFolderModel,
  SavedCaptionModel,
} from '../models/Operations.js';

export const mediaRouter = Router();
mediaRouter.use(requireAuth);

const ALLOWED_MIME_PREFIXES = ['image/', 'video/', 'application/pdf'];
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: (_req, file, cb) => {
    const allowed = ALLOWED_MIME_PREFIXES.some((prefix) => file.mimetype.startsWith(prefix));
    if (!allowed) {
      cb(new Error(`Unsupported file format (${file.mimetype}). Allowed: images, videos, PDFs.`));
      return;
    }
    cb(null, true);
  },
});

const folderSchema = z.object({
  name: z.string().min(1),
  client_id: z.string().min(1),
});

const captionSchema = z.object({
  client_id: z.string().min(1),
  title: z.string().min(1),
  content: z.string().min(1),
  platform: z.string().nullable().optional(),
  category: z.string().optional(),
});

const hashtagSchema = z.object({
  client_id: z.string().min(1),
  name: z.string().min(1),
  hashtags: z.array(z.string()).min(1),
});

// Folders
mediaRouter.post(
  '/folders',
  requireRole('super_admin', 'company_manager', 'team_member'),
  validateBody(folderSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const body = req.body as z.infer<typeof folderSchema>;
      if (!canAccessCompany(user, body.client_id)) {
        throw new HttpError(403, 'Access denied for this company.');
      }
      const created = await MediaFolderModel.create({
        _id: `fld-${crypto.randomUUID().slice(0, 8)}`,
        workspace_id: user.workspace_id,
        client_id: body.client_id,
        name: body.name.trim(),
      });
      res.status(201).json({ folder: created.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

mediaRouter.patch(
  '/folders/:id',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const folder = await MediaFolderModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!folder) throw new HttpError(404, 'Folder not found.');
      if (!canAccessCompany(user, folder.client_id)) throw new HttpError(403, 'Access denied.');
      folder.name = String(req.body?.name ?? folder.name).trim();
      await folder.save();
      res.json({ folder: folder.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

mediaRouter.delete(
  '/folders/:id',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const folder = await MediaFolderModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!folder) throw new HttpError(404, 'Folder not found.');
      if (!canAccessCompany(user, folder.client_id)) throw new HttpError(403, 'Access denied.');
      await MediaAssetModel.updateMany(
        { workspace_id: user.workspace_id, folder_id: folder._id },
        { $set: { folder_id: null } }
      );
      await folder.deleteOne();
      res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      next(err);
    }
  }
);

// Media list & upload (Cloudinary)
mediaRouter.get('/assets', async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const clientId = typeof req.query.client_id === 'string' ? req.query.client_id : undefined;
    const { filter, forbidden } = buildCompanyScopedFilter(user, clientId, 'client_id');
    if (forbidden) throw new HttpError(403, 'Access denied for this company.');
    const assets = await MediaAssetModel.find(filter).sort({ created_at: -1 });
    const firebaseReady = await isFirebaseStorageReady(user.workspace_id);
    res.json({
      assets: assets.map((d) => d.toJSON()),
      cloudinaryConfigured: isCloudinaryConfigured,
      firebaseStorageConfigured: firebaseReady,
    });
  } catch (err) {
    next(err);
  }
});

mediaRouter.post(
  '/upload',
  upload.single('file'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const clientId = typeof req.body.client_id === 'string' ? req.body.client_id : '';
      if (!clientId || !canAccessCompany(user, clientId)) {
        throw new HttpError(403, 'You must select an authorized company workspace to upload assets.');
      }

      if (!req.file) {
        throw new HttpError(400, 'No file received in upload payload.');
      }

      const folderId = typeof req.body.folder_id === 'string' && req.body.folder_id ? req.body.folder_id : null;
      const requestedType = typeof req.body.media_type === 'string' ? req.body.media_type : undefined;
      const detectedType =
        requestedType ||
        (req.file.mimetype.startsWith('video/')
          ? 'video'
          : req.file.mimetype === 'application/pdf'
            ? 'document'
            : 'image');

      let fileUrl = '';
      let publicId: string | null = null;
      let width: number | undefined;
      let height: number | undefined;

      const firebaseReady = await isFirebaseStorageReady(user.workspace_id);
      if (firebaseReady) {
        try {
          const safeName = req.file.originalname.replace(/[^a-zA-Z0-9._-]+/g, '-');
          const destination = `planner/${user.workspace_id}/${clientId}/${Date.now()}-${safeName}`;
          const uploaded = await uploadBufferToFirebaseStorage(req.file.buffer, {
            workspaceId: user.workspace_id,
            destination,
            contentType: req.file.mimetype,
          });
          fileUrl = uploaded.url;
          publicId = uploaded.storagePath;
        } catch (storageErr) {
          const detail = storageErr instanceof Error ? storageErr.message : String(storageErr);
          throw new HttpError(
            503,
            `Firebase Storage upload unavailable (${detail}). Enable Build -> Storage in Firebase Console or configure Cloudinary.`
          );
        }
      } else if (isCloudinaryConfigured) {
        const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
          folder: `planner/${user.workspace_id}/${clientId}`,
          resourceType: req.file.mimetype.startsWith('video/')
            ? 'video'
            : req.file.mimetype === 'application/pdf'
              ? 'raw'
              : 'image',
          originalName: req.file.originalname,
        });
        fileUrl = uploaded.url;
        publicId = uploaded.publicId;
        width = uploaded.width;
        height = uploaded.height;
      } else {
        throw new HttpError(
          503,
          'Cloud media storage is not configured on this server. Connect Firebase Storage (in Settings → Firebase Integration or FIREBASE_* env vars) or configure Cloudinary credentials in server/.env.'
        );
      }

      const asset = await MediaAssetModel.create({
        _id: `med-${crypto.randomUUID().slice(0, 8)}`,
        workspace_id: user.workspace_id,
        client_id: clientId,
        folder_id: folderId,
        name: req.file.originalname,
        file_url: fileUrl,
        storage_path: publicId,
        media_type: detectedType,
        mime_type: req.file.mimetype,
        file_size: req.file.size,
        width: width ?? null,
        height: height ?? null,
      });

      await ActivityLogModel.create({
        workspace_id: user.workspace_id,
        client_id: clientId,
        actor_name: user.full_name,
        action: 'Uploaded cloud media asset',
        entity_type: 'media',
        entity_label: asset.name,
      });

      res.status(201).json({ asset: asset.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

mediaRouter.patch('/assets/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const asset = await MediaAssetModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
    if (!asset) throw new HttpError(404, 'Media asset not found.');
    if (!canAccessCompany(user, asset.client_id)) throw new HttpError(403, 'Access denied.');

    if (typeof req.body?.name === 'string' && req.body.name.trim()) {
      asset.name = req.body.name.trim();
    }
    if (req.body?.folder_id !== undefined) {
      asset.folder_id = req.body.folder_id || null;
    }
    await asset.save();
    res.json({ asset: asset.toJSON() });
  } catch (err) {
    next(err);
  }
});

mediaRouter.delete(
  '/assets/:id',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const asset = await MediaAssetModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!asset) throw new HttpError(404, 'Media asset not found.');
      if (!canAccessCompany(user, asset.client_id)) throw new HttpError(403, 'Access denied.');

      if (asset.storage_path) {
        if (asset.storage_path.startsWith('firebase:')) {
          await deleteFromFirebaseStorage(asset.storage_path, user.workspace_id).catch(() => undefined);
        } else {
          await deleteFromCloudinary(asset.storage_path, asset.mime_type).catch(() => undefined);
        }
      }
      await asset.deleteOne();
      res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      next(err);
    }
  }
);

// Captions & Hashtag collections
mediaRouter.post(
  '/captions',
  requireRole('super_admin', 'company_manager', 'team_member'),
  validateBody(captionSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const body = req.body as z.infer<typeof captionSchema>;
      if (!canAccessCompany(user, body.client_id)) throw new HttpError(403, 'Access denied.');
      const created = await SavedCaptionModel.create({
        _id: `cap-${crypto.randomUUID().slice(0, 8)}`,
        workspace_id: user.workspace_id,
        ...body,
      });
      res.status(201).json({ caption: created.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

mediaRouter.delete(
  '/captions/:id',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const doc = await SavedCaptionModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!doc) throw new HttpError(404, 'Caption not found.');
      if (doc.client_id && !canAccessCompany(user, doc.client_id)) throw new HttpError(403, 'Access denied.');
      await doc.deleteOne();
      res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      next(err);
    }
  }
);

mediaRouter.post(
  '/hashtags',
  requireRole('super_admin', 'company_manager', 'team_member'),
  validateBody(hashtagSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const body = req.body as z.infer<typeof hashtagSchema>;
      if (!canAccessCompany(user, body.client_id)) throw new HttpError(403, 'Access denied.');
      const created = await HashtagCollectionModel.create({
        _id: `hash-${crypto.randomUUID().slice(0, 8)}`,
        workspace_id: user.workspace_id,
        ...body,
      });
      res.status(201).json({ hashtagCollection: created.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

mediaRouter.delete(
  '/hashtags/:id',
  requireRole('super_admin', 'company_manager', 'team_member'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const doc = await HashtagCollectionModel.findOne({ _id: req.params.id, workspace_id: user.workspace_id });
      if (!doc) throw new HttpError(404, 'Hashtag collection not found.');
      if (doc.client_id && !canAccessCompany(user, doc.client_id)) throw new HttpError(403, 'Access denied.');
      await doc.deleteOne();
      res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      next(err);
    }
  }
);
