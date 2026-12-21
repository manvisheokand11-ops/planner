import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  clearCachedFirebaseApps,
  encryptCredential,
  resolveFirebaseCredentials,
  verifyFirebaseCredentialsLive,
} from '../config/firebase.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { requireRole } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import { IntegrationModel } from '../models/Integration.js';
import { ActivityLogModel } from '../models/Operations.js';

export const integrationsRouter = Router();

const connectFirebaseSchema = z.object({
  project_id: z.string().min(2, 'Firebase Project ID is required.'),
  storage_bucket: z.string().optional(),
  client_email: z.string().email('Valid service account client_email is required.'),
  private_key: z.string().optional(),
  service_account_json: z.string().optional(),
});

function parsePrivateInputs(body: z.infer<typeof connectFirebaseSchema>) {
  if (body.service_account_json?.trim()) {
    try {
      const parsed = JSON.parse(body.service_account_json) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      return {
        projectId: parsed.project_id || body.project_id.trim(),
        clientEmail: parsed.client_email || body.client_email.trim(),
        privateKey: (parsed.private_key || body.private_key || '').replace(/\\n/g, '\n'),
        storageBucket:
          body.storage_bucket?.trim() || `${parsed.project_id || body.project_id.trim()}.firebasestorage.app`,
      };
    } catch {
      throw new HttpError(400, 'Invalid Service Account JSON format.');
    }
  }

  return {
    projectId: body.project_id.trim(),
    clientEmail: body.client_email.trim(),
    privateKey: (body.private_key || '').replace(/\\n/g, '\n'),
    storageBucket: body.storage_bucket?.trim() || `${body.project_id.trim()}.firebasestorage.app`,
  };
}

// Safe public/status endpoint (never exposes secrets)
integrationsRouter.get('/firebase/status', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.user!;
    const resolved = await resolveFirebaseCredentials(user.workspace_id);
    if (!resolved.creds) {
      res.json({
        configured: false,
        source: 'none',
        projectId: null,
        storageBucket: null,
        clientEmailMasked: null,
        authReady: false,
        storageReady: false,
        lastVerifiedAt: null,
      });
      return;
    }

    const result = await verifyFirebaseCredentialsLive(resolved.creds);
    res.json({
      ...result,
      source: resolved.source,
      lastVerifiedAt: resolved.lastVerifiedAt ?? result.lastVerifiedAt ?? null,
    });
  } catch (err) {
    next(err);
  }
});

// Test live Firebase Auth + Storage connection without saving credentials
integrationsRouter.post(
  '/firebase/verify',
  requireAuth,
  requireRole('super_admin'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const hasBodyInputs = Boolean(
        req.body?.project_id || req.body?.service_account_json
      );

      let creds;
      if (hasBodyInputs) {
        const body = connectFirebaseSchema.parse(req.body);
        creds = parsePrivateInputs(body);
        if (!creds.privateKey) {
          const existing = await resolveFirebaseCredentials(user.workspace_id);
          if (existing.creds?.privateKey) {
            creds.privateKey = existing.creds.privateKey;
          } else {
            throw new HttpError(400, 'Service account private_key or JSON is required.');
          }
        }
      } else {
        const resolved = await resolveFirebaseCredentials(user.workspace_id);
        if (!resolved.creds) {
          throw new HttpError(
            400,
            'No Firebase credentials configured yet. Enter Project ID, Client Email, and Private Key (or configure FIREBASE_* in server/.env).'
          );
        }
        creds = resolved.creds;
      }

      const verification = await verifyFirebaseCredentialsLive(creds);
      if (!verification.authReady) {
        res.status(400).json({
          ...verification,
          error: verification.error || 'Unable to verify Firebase project with provided credentials.',
        });
        return;
      }

      res.json(verification);
    } catch (err) {
      next(err);
    }
  }
);

// Verify live connection first, then store AES-256-GCM encrypted credentials in MongoDB
integrationsRouter.post(
  '/firebase/connect',
  requireAuth,
  requireRole('super_admin'),
  validateBody(connectFirebaseSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const creds = parsePrivateInputs(req.body as z.infer<typeof connectFirebaseSchema>);
      if (!creds.privateKey) {
        throw new HttpError(400, 'Service account private key (or JSON) is required to connect Firebase.');
      }

      const verification = await verifyFirebaseCredentialsLive(creds);
      if (!verification.authReady) {
        throw new HttpError(
          400,
          verification.error || 'Firebase verification failed. Credentials were not saved.'
        );
      }

      const nowIso = new Date().toISOString();
      await clearCachedFirebaseApps();
      await IntegrationModel.findOneAndUpdate(
        { workspace_id: user.workspace_id, provider: 'firebase' },
        {
          $set: {
            project_id: creds.projectId,
            storage_bucket: creds.storageBucket || `${creds.projectId}.firebasestorage.app`,
            client_email: creds.clientEmail,
            encrypted_private_key: encryptCredential(creds.privateKey),
            verified: true,
            last_verified_at: nowIso,
            connected_by: user.id,
          },
          $setOnInsert: {
            _id: `int-fb-${crypto.randomUUID().slice(0, 8)}`,
          },
        },
        { upsert: true, new: true }
      );

      await ActivityLogModel.create({
        workspace_id: user.workspace_id,
        actor_name: user.full_name,
        action: 'Connected & verified Firebase integration',
        entity_type: 'company',
        entity_label: creds.projectId,
      });

      res.json({
        ...verification,
        source: 'workspace',
        lastVerifiedAt: nowIso,
      });
    } catch (err) {
      next(err);
    }
  }
);

integrationsRouter.post(
  '/firebase/disconnect',
  requireAuth,
  requireRole('super_admin'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      await IntegrationModel.findOneAndDelete({
        workspace_id: user.workspace_id,
        provider: 'firebase',
      });
      await clearCachedFirebaseApps();

      await ActivityLogModel.create({
        workspace_id: user.workspace_id,
        actor_name: user.full_name,
        action: 'Disconnected workspace Firebase integration',
        entity_type: 'company',
        entity_label: 'Firebase',
      });

      res.json({ disconnected: true });
    } catch (err) {
      next(err);
    }
  }
);
