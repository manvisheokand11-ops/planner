type ExpressRequestHandler = (req: unknown, res: unknown) => unknown;

let cachedHandler: ExpressRequestHandler | null = null;
let initPromise: Promise<ExpressRequestHandler> | null = null;

async function ensureHandler(): Promise<ExpressRequestHandler> {
  if (cachedHandler) return cachedHandler;
  if (!initPromise) {
    initPromise = (async () => {
      // Dynamic ESM imports ensure Vercel's CJS lambda wrapper never invokes require() on ESM modules
      const [{ createApp }, { connectDatabase }, { ensureSeedData }] = await Promise.all([
        import('../server/dist/app.js'),
        import('../server/dist/config/db.js'),
        import('../server/dist/seed/seedDemo.js'),
      ]);
      await connectDatabase();
      await ensureSeedData();
      cachedHandler = createApp() as unknown as ExpressRequestHandler;
      return cachedHandler;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export default async function handler(req: { url?: string }, res: unknown) {
  const app = await ensureHandler();
  if (req.url && !req.url.startsWith('/api')) {
    req.url = `/api${req.url.startsWith('/') ? req.url : `/${req.url}`}`;
  }
  return app(req, res);
}
