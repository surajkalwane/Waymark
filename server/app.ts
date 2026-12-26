import express, { type Express } from 'express';
import { apiErrorHandler } from './apiErrorHandler';
import { registerApiInfoRoutes } from './routes/apiInfo';
import { registerImageExtractionRoutes } from './routes/imageExtraction';
import { registerLinkCaptureRoutes } from './routes/linkCapture';
import { registerLibraryAiRoutes } from './routes/libraryAi';

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const apiRouter = express.Router();

  // Lightweight in-memory per-IP rate limiter for outbound fetching & AI endpoints
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  const checkRateLimit = (req: express.Request, res: express.Response, maxPerMinute = 45): boolean => {
    const key = req.ip || 'local';
    const now = Date.now();
    if (rateBuckets.size > 500) {
      for (const [bucketKey, bucket] of rateBuckets.entries()) {
        if (now > bucket.resetAt) rateBuckets.delete(bucketKey);
      }
    }
    const entry = rateBuckets.get(key);
    if (!entry || now > entry.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      return true;
    }
    if (entry.count >= maxPerMinute) {
      res.status(429).json({ error: 'Too many requests in a short time. Please wait a moment and try again.' });
      return false;
    }
    entry.count += 1;
    return true;
  };

  registerApiInfoRoutes(apiRouter);
  registerImageExtractionRoutes(apiRouter, checkRateLimit);
  apiRouter.use(express.json({ limit: '512kb' }));
  registerLinkCaptureRoutes(apiRouter, checkRateLimit);
  registerLibraryAiRoutes(apiRouter, checkRateLimit);

  apiRouter.use(apiErrorHandler);

  // Mount router under /api
  app.use('/api', apiRouter);

  return app;
}
