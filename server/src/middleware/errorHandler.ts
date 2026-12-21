import type { NextFunction, Request, Response } from 'express';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (res.headersSent) return;

  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  if (err instanceof Error && err.message.includes('not allowed by CORS')) {
    res.status(403).json({ error: err.message });
    return;
  }

  if (err && typeof err === 'object' && 'code' in err && (err as { code?: number }).code === 11000) {
    res.status(409).json({ error: 'A record with this unique value already exists.' });
    return;
  }

  const message = err instanceof Error ? err.message : 'Internal server error';
  console.error('[Express Error]', err);
  res.status(500).json({ error: message });
}
