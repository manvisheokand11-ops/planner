type ExpressRequestHandler = (req: unknown, res: unknown) => unknown;

let cachedHandler: ExpressRequestHandler | null = null;
let initPromise: Promise<ExpressRequestHandler> | null = null;

async function ensureHandler(): Promise<ExpressRequestHandler> {
  if (cachedHandler) return cachedHandler;
  if (!initPromise) {
    initPromise = (async () => {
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

  const rawUrl = req.url || '/';
  const parsed = new URL(rawUrl, 'http://localhost');
  const apiPath = parsed.searchParams.get('__api_path');
  if (apiPath !== null) {
    parsed.searchParams.delete('__api_path');
    const cleanSubpath = apiPath.replace(/^\/+/, '');
    const qs = parsed.searchParams.toString();
    req.url = `/api${cleanSubpath ? `/${cleanSubpath}` : ''}${qs ? `?${qs}` : ''}`;
  } else if (!rawUrl.startsWith('/api')) {
    req.url = `/api${rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`}`;
  }

  return app(req, res);
}
