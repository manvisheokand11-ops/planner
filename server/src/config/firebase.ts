import crypto from 'node:crypto';
import type { App } from 'firebase-admin/app';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { IntegrationModel } from '../models/Integration.js';
import { env } from './env.js';

async function loadFirebaseAdmin() {
  const [appMod, authMod, storageMod] = await Promise.all([
    import('firebase-admin/app'),
    import('firebase-admin/auth'),
    import('firebase-admin/storage'),
  ]);
  return { ...appMod, ...authMod, ...storageMod };
}

export interface FirebaseCredentialsInput {
  projectId: string;
  clientEmail: string;
  privateKey: string;
  storageBucket?: string;
}

export interface FirebaseStatusResult {
  configured: boolean;
  source: 'env' | 'workspace' | 'none';
  projectId: string | null;
  storageBucket: string | null;
  clientEmailMasked: string | null;
  authReady: boolean;
  storageReady: boolean;
  error?: string;
  lastVerifiedAt?: string | null;
}

function deriveEncryptionKey(): Buffer {
  const secret = env.jwtSecret || 'planner-fallback-encryption-key-dev';
  return crypto.createHash('sha256').update(secret).digest();
}

export function encryptCredential(plainText: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}.${tag.toString('hex')}.${encrypted.toString('hex')}`;
}

export function decryptCredential(payload: string): string {
  const [ivHex, tagHex, dataHex] = payload.split('.');
  if (!ivHex || !tagHex || !dataHex) {
    throw new Error('Malformed encrypted credential payload.');
  }
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    deriveEncryptionKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

function maskEmail(email?: string | null): string | null {
  if (!email) return null;
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  return `${local.slice(0, 4)}***@${domain}`;
}

function parseEnvCredentials(): FirebaseCredentialsInput | null {
  if (env.firebaseServiceAccountJson) {
    try {
      const parsed = JSON.parse(env.firebaseServiceAccountJson) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id,
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key.replace(/\\n/g, '\n'),
          storageBucket: env.firebaseStorageBucket || `${parsed.project_id}.firebasestorage.app`,
        };
      }
    } catch {
      // Ignore malformed JSON string
    }
  }

  if (env.firebaseProjectId && env.firebaseClientEmail && env.firebasePrivateKey) {
    return {
      projectId: env.firebaseProjectId,
      clientEmail: env.firebaseClientEmail,
      privateKey: env.firebasePrivateKey.replace(/\\n/g, '\n'),
      storageBucket: env.firebaseStorageBucket || `${env.firebaseProjectId}.firebasestorage.app`,
    };
  }

  return null;
}

export async function resolveFirebaseCredentials(workspaceId = 'ws-atelier-main'): Promise<{
  creds: FirebaseCredentialsInput | null;
  source: 'env' | 'workspace' | 'none';
  lastVerifiedAt?: string | null;
}> {
  const saved = await IntegrationModel.findOne({
    workspace_id: workspaceId,
    provider: 'firebase',
  }).select('+encrypted_private_key');

  if (saved) {
    return {
      creds: {
        projectId: saved.project_id,
        clientEmail: saved.client_email,
        privateKey: decryptCredential(saved.encrypted_private_key),
        storageBucket: saved.storage_bucket || `${saved.project_id}.firebasestorage.app`,
      },
      source: 'workspace',
      lastVerifiedAt: saved.last_verified_at ?? null,
    };
  }

  const fromEnv = parseEnvCredentials();
  if (fromEnv) {
    return { creds: fromEnv, source: 'env', lastVerifiedAt: null };
  }

  return { creds: null, source: 'none', lastVerifiedAt: null };
}

async function getOrInitFirebaseApp(
  creds: FirebaseCredentialsInput,
  ephemeral = false
): Promise<{ app: App; cleanup: () => Promise<void> }> {
  const { cert, deleteApp, getApps, initializeApp } = await loadFirebaseAdmin();
  const appName = ephemeral
    ? `planner-verify-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    : `planner-firebase-${creds.projectId}`;

  if (!ephemeral) {
    const existing = getApps().find((a) => a.name === appName);
    if (existing) {
      return { app: existing, cleanup: async () => undefined };
    }
  }

  const app = initializeApp(
    {
      credential: cert({
        projectId: creds.projectId,
        clientEmail: creds.clientEmail,
        privateKey: creds.privateKey.replace(/\\n/g, '\n'),
      }),
      storageBucket: creds.storageBucket || undefined,
    },
    appName
  );

  return {
    app,
    cleanup: ephemeral ? async () => { await deleteApp(app).catch(() => undefined); } : async () => undefined,
  };
}

export async function clearCachedFirebaseApps(): Promise<void> {
  const { deleteApp, getApps } = await loadFirebaseAdmin();
  await Promise.all(getApps().map((app) => deleteApp(app).catch(() => undefined)));
}

export async function verifyFirebaseCredentialsLive(
  creds: FirebaseCredentialsInput
): Promise<FirebaseStatusResult> {
  try {
    const { getAuth, getStorage } = await loadFirebaseAdmin();
    const { app, cleanup } = await getOrInitFirebaseApp(creds, true);
    let authReady = false;
    let storageReady = false;
    const errors: string[] = [];

    try {
      await getAuth(app).listUsers(1);
      authReady = true;
    } catch (err) {
      errors.push(`Auth check failed: ${err instanceof Error ? err.message : String(err)}`);
    }

    if (creds.storageBucket) {
      try {
        const [exists] = await getStorage(app).bucket(creds.storageBucket).exists();
        if (exists) {
          storageReady = true;
        } else {
          errors.push(`Storage bucket "${creds.storageBucket}" does not exist or is unreachable.`);
        }
      } catch (err) {
        errors.push(`Storage check failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    await cleanup();

    return {
      configured: authReady || storageReady,
      source: 'workspace',
      projectId: creds.projectId,
      storageBucket: creds.storageBucket || null,
      clientEmailMasked: maskEmail(creds.clientEmail),
      authReady,
      storageReady,
      error: errors.length ? errors.join(' | ') : undefined,
      lastVerifiedAt: authReady ? new Date().toISOString() : null,
    };
  } catch (initErr) {
    return {
      configured: false,
      source: 'workspace',
      projectId: creds.projectId,
      storageBucket: creds.storageBucket || null,
      clientEmailMasked: maskEmail(creds.clientEmail),
      authReady: false,
      storageReady: false,
      error: initErr instanceof Error ? initErr.message : String(initErr),
      lastVerifiedAt: null,
    };
  }
}

export async function verifyFirebaseIdToken(
  idToken: string,
  workspaceId = 'ws-atelier-main'
): Promise<DecodedIdToken> {
  const { creds } = await resolveFirebaseCredentials(workspaceId);
  if (!creds) {
    throw new Error(
      'Firebase Admin SDK is not configured on the backend. Add FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY or connect Firebase in Settings.'
    );
  }
  const { getAuth } = await loadFirebaseAdmin();
  const { app } = await getOrInitFirebaseApp(creds, false);
  return getAuth(app).verifyIdToken(idToken);
}

export async function ensureFirebaseAuthUser(options: {
  email: string;
  password: string;
  displayName: string;
  workspaceId?: string;
}): Promise<{ uid: string } | null> {
  const { creds } = await resolveFirebaseCredentials(options.workspaceId || 'ws-atelier-main');
  if (!creds) {
    return null;
  }
  const { getAuth } = await loadFirebaseAdmin();
  const { app } = await getOrInitFirebaseApp(creds, false);
  const auth = getAuth(app);

  try {
    const existing = await auth.getUserByEmail(options.email);
    const updated = await auth.updateUser(existing.uid, {
      password: options.password,
      displayName: options.displayName,
      disabled: false,
    });
    return { uid: updated.uid };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/user-not-found') {
      const created = await auth.createUser({
        email: options.email,
        password: options.password,
        displayName: options.displayName,
        emailVerified: true,
        disabled: false,
      });
      return { uid: created.uid };
    }
    throw err;
  }
}

export async function isFirebaseStorageReady(workspaceId = 'ws-atelier-main'): Promise<boolean> {
  const { creds } = await resolveFirebaseCredentials(workspaceId);
  return Boolean(creds && creds.storageBucket);
}

export async function uploadBufferToFirebaseStorage(
  buffer: Buffer,
  options: {
    workspaceId?: string;
    destination: string;
    contentType: string;
  }
): Promise<{ url: string; storagePath: string }> {
  const { creds } = await resolveFirebaseCredentials(options.workspaceId);
  if (!creds || !creds.storageBucket) {
    throw new Error(
      'Firebase Storage bucket is not configured. Set FIREBASE_STORAGE_BUCKET or connect Firebase Storage in Settings.'
    );
  }

  const { getStorage } = await loadFirebaseAdmin();
  const { app } = await getOrInitFirebaseApp(creds, false);
  const bucket = getStorage(app).bucket(creds.storageBucket);
  const file = bucket.file(options.destination);

  await file.save(buffer, {
    contentType: options.contentType,
    resumable: false,
    metadata: {
      cacheControl: 'public, max-age=31536000',
    },
  });

  const [signedUrl] = await file.getSignedUrl({
    action: 'read',
    expires: Date.now() + 1000 * 60 * 60 * 24 * 365 * 5,
  });

  return {
    url: signedUrl,
    storagePath: `firebase:${options.destination}`,
  };
}

export async function deleteFromFirebaseStorage(
  storagePath: string,
  workspaceId = 'ws-atelier-main'
): Promise<void> {
  if (!storagePath.startsWith('firebase:')) return;
  const objectPath = storagePath.slice('firebase:'.length);
  const { creds } = await resolveFirebaseCredentials(workspaceId);
  if (!creds || !creds.storageBucket) return;

  const { getStorage } = await loadFirebaseAdmin();
  const { app } = await getOrInitFirebaseApp(creds, false);
  await getStorage(app)
    .bucket(creds.storageBucket)
    .file(objectPath)
    .delete({ ignoreNotFound: true });
}
