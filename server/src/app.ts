import { existsSync } from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import type { AppConfig } from './config.ts';
import { httpRateLimit, RateLimiter } from './middleware/rateLimit.ts';
import { securityHeaders } from './middleware/security.ts';
import { apiRouter, type ApiDeps } from './routes/api.ts';
import type { Logger } from './utils/logger.ts';

export function createApp(config: AppConfig, deps: ApiDeps, logger: Logger, clientDir: string) {
  const app = express();
  app.disable('x-powered-by');
  const trust = Number(config.trustProxy);
  app.set('trust proxy', Number.isNaN(trust) ? config.trustProxy : trust);
  app.use(securityHeaders(config.isProd));
  app.use(express.json({ limit: '8kb' }));

  // CORS for the HTTP API is only needed when the client is hosted on another origin.
  if (config.clientOrigins.length) {
    app.use('/api', (req, res, next) => {
      const origin = req.header('origin');
      if (origin && config.clientOrigins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
        res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
      }
      if (req.method === 'OPTIONS') {
        res.sendStatus(204);
        return;
      }
      next();
    });
  }

  const limiter = new RateLimiter(60, 1);
  setInterval(() => limiter.prune(), 5 * 60_000).unref();
  app.use('/api', httpRateLimit(limiter), apiRouter(deps));
  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, error: 'Not found' });
  });

  if (existsSync(clientDir)) {
    // Hashed assets can be cached forever; index.html must always revalidate.
    app.use(
      '/assets',
      express.static(path.join(clientDir, 'assets'), { immutable: true, maxAge: '365d', fallthrough: false }),
    );
    app.use(express.static(clientDir, { index: false, maxAge: '1h' }));
    const indexFile = path.join(clientDir, 'index.html');
    // SPA fallback (invite links like /r/ABC234 land here).
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/socket.io')) return next();
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexFile);
    });
  } else {
    logger.warn(`Client build not found at ${clientDir} — run "npm run build" (API and sockets still work).`);
    app.get('/', (_req, res) => {
      res.type('text/plain').send('Guess My Mind server is running. Build the client with "npm run build".');
    });
  }

  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const status = typeof err === 'object' && err && 'status' in err ? Number((err as { status: unknown }).status) : 500;
    if (status >= 500) logger.error('HTTP error', { err, path: req.path });
    if (!res.headersSent) res.status(status || 500).json({ ok: false, error: status === 404 ? 'Not found' : 'Internal error' });
  });

  return app;
}
