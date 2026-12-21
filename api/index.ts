import { createApp } from '../server/dist/app.js';
import { connectDatabase } from '../server/dist/config/db.js';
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

export default async function handler(req: unknown, res: unknown) {
  await ensureInitialized();
  return app(req as never, res as never);
}
