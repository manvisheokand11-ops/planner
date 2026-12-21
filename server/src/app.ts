import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRateLimiter, corsMiddleware, helmetMiddleware } from './middleware/security.js';
import { authRouter } from './routes/auth.js';
import { companiesRouter } from './routes/companies.js';
import { integrationsRouter } from './routes/integrations.js';
import { mediaRouter } from './routes/media.js';
import { operationsRouter } from './routes/operations.js';
import { postsRouter } from './routes/posts.js';
import { usersRouter } from './routes/users.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmetMiddleware);
  app.use(corsMiddleware);
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use('/api', apiRateLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'PLANNER MERN API',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api', authRouter); // Exposes GET /api/bootstrap cleanly
  app.use('/api/users', usersRouter);
  app.use('/api/companies', companiesRouter);
  app.use('/api/posts', postsRouter);
  app.use('/api/media', mediaRouter);
  app.use('/api/integrations', integrationsRouter);
  app.use('/api', operationsRouter);

  // When hosted as a unified Node Web Service (e.g. Render), serve built React assets
  if (process.env.VERCEL !== '1') {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const distDir = path.resolve(__dirname, '../../dist');
    const indexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
      app.use(express.static(distDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api')) return next();
        res.sendFile(indexHtml);
      });
    }
  }

  app.use(errorHandler);
  return app;
}
