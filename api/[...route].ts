// @ts-ignore resolved after buildCommand compiles server/dist
import { createApp } from '../server/dist/app.js';
// @ts-ignore resolved after buildCommand compiles server/dist
import { connectDatabase } from '../server/dist/config/db.js';
// @ts-ignore resolved after buildCommand compiles server/dist
import { ensureSeedData } from '../server/dist/seed/seedDemo.js';

const app = createApp();
let initPromise: Promise<void> | null = null;

async function ensureInitialized() {
  if (!initPromise) {
    initPromise = (async () => {
      await connectDatabase();
      await ensureSeedData();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}

export default async function handler(req: { url?: string }, res: unknown) {
  await ensureInitialized();
  if (req.url && !req.url.startsWith('/api')) {
    req.url = `/api${req.url.startsWith('/') ? req.url : `/${req.url}`}`;
  }
  return app(req as never, res as never);
}
