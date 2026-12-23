import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { extractWebpageMetadata, detectContentTypeHint, type ContentTypeCategory } from './extractor';
import {
  AI_MODELS,
  analyzeWebpageContent,
  answerLibraryQuestion,
  extractLinksFromImageWithGemini,
  generateSmartTopicGroups,
  generateTextEmbedding,
  isGeminiConfigured,
  synthesizeComparisonBrief,
  understandSearchQuery,
} from './gemini';
import { parseImageUploadPayload } from './imageLinks';
import { safeCheckLinkHealth, safeFetchWebpage, validatePublicUrl } from './ssrf';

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
  const checkRateLimit = (req: Request, res: Response, maxPerMinute = 45): boolean => {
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

  // Root endpoint for /api
  apiRouter.get('/', (_req: Request, res: Response) => {
    res.json({
      name: 'Waymark API',
      status: 'online',
      version: '1.0.0',
      aiConfigured: isGeminiConfigured(),
    });
  });

  // Dedicated multimodal image link extraction endpoint (mounted before global 512kb JSON limit)
  apiRouter.post(
    '/links/extract-from-image',
    express.json({ limit: '6mb' }),
    async (req: Request, res: Response) => {
      if (!checkRateLimit(req, res, 20)) return;
      const parsed = parseImageUploadPayload({
        mimeType: req.body?.mimeType,
        base64Data: req.body?.base64Data,
      });
      if (!parsed.ok) {
        res.status(400).json({
          status: 'error',
          detectedContext: '',
          links: [],
          reason: parsed.error,
        });
        return;
      }

      const result = await extractLinksFromImageWithGemini({
        mimeType: parsed.mimeType,
        base64Data: parsed.base64Data,
      });
      res.json(result);
    }
  );

  apiRouter.use(express.json({ limit: '512kb' }));

  apiRouter.get('/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      aiConfigured: isGeminiConfigured(),
      textModel: AI_MODELS.textModel,
      embeddingModel: AI_MODELS.embeddingModel,
    });
  });

  apiRouter.post('/links/preview', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res, 40)) return;
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Please provide a URL to fetch.' });
      return;
    }

    let normalizedUrl: URL;
    try {
      normalizedUrl = validatePublicUrl(rawUrl);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid URL.',
        code: 'INVALID_URL',
      });
      return;
    }

    try {
      const fetched = await safeFetchWebpage(normalizedUrl.toString());
      if (!fetched.html) {
        const domain = new URL(fetched.finalUrl).hostname.replace(/^www\./, '');
        res.json({
          ok: true,
          partial: true,
          warning: `This URL points to non-HTML content (${fetched.contentType || 'binary file'}). Basic metadata was saved.`,
          metadata: {
            url: fetched.finalUrl,
            domain,
            title: decodeURIComponent(new URL(fetched.finalUrl).pathname.split('/').filter(Boolean).pop() || domain),
            description: '',
            thumbnail: null,
            favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`,
            siteName: null,
            author: null,
            publishedAt: null,
            mainText: '',
            wordCount: 0,
            detectedTypeHint: detectContentTypeHint(fetched.finalUrl, '', null),
          },
        });
        return;
      }

      const extracted = extractWebpageMetadata(fetched.html, fetched.finalUrl);
      res.json({
        ok: true,
        partial: extracted.wordCount < 15,
        warning:
          extracted.wordCount < 15
            ? 'This page exposed very little readable text (it may require JavaScript or sign-in).'
            : null,
        metadata: extracted,
      });
    } catch (err) {
      const domain = normalizedUrl.hostname.replace(/^www\./, '');
      res.status(200).json({
        ok: false,
        partial: true,
        error: err instanceof Error ? err.message : 'Could not fetch this webpage.',
        metadata: {
          url: normalizedUrl.toString(),
          domain,
          title: domain,
          description: '',
          thumbnail: null,
          favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`,
          siteName: null,
          author: null,
          publishedAt: null,
          mainText: '',
          wordCount: 0,
          detectedTypeHint: detectContentTypeHint(normalizedUrl.toString(), '', null),
        },
      });
    }
  });

  apiRouter.post('/links/analyze', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res, 30)) return;
    const body = req.body ?? {};
    const url = typeof body.url === 'string' ? body.url.trim().slice(0, 2000) : '';
    const domain = typeof body.domain === 'string' ? body.domain.trim().slice(0, 255) : '';
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 300) : '';
    const description = typeof body.description === 'string' ? body.description.trim().slice(0, 1000) : '';
    const mainText = typeof body.mainText === 'string' ? body.mainText.trim().slice(0, 12000) : '';
    const validTypes: ContentTypeCategory[] = ['article', 'video', 'social', 'documentation', 'tool', 'website'];
    const detectedTypeHint: ContentTypeCategory = validTypes.includes(body.detectedTypeHint)
      ? body.detectedTypeHint
      : 'website';

    if (!url || !domain) {
      res.status(400).json({ error: 'Missing required url or domain fields.' });
      return;
    }

    const analysis = await analyzeWebpageContent({
      url,
      domain,
      title,
      description,
      mainText,
      detectedTypeHint,
    });

    res.json(analysis);
  });

  apiRouter.post('/links/embed', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res, 45)) return;
    const text = typeof req.body?.text === 'string' ? req.body.text : '';
    if (!text.trim()) {
      res.status(400).json({ error: 'Text is required to generate an embedding.' });
      return;
    }
    const result = await generateTextEmbedding(text);
    res.json(result);
  });

  apiRouter.post('/search/understand', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res, 60)) return;
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (!query) {
      res.status(400).json({ error: 'Search query is required.' });
      return;
    }
    const availableTopics = Array.isArray(req.body?.availableTopics)
      ? req.body.availableTopics.filter((x: unknown): x is string => typeof x === 'string').slice(0, 50)
      : [];
    const currentDateIso =
      typeof req.body?.currentDateIso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(req.body.currentDateIso)
        ? req.body.currentDateIso.slice(0, 10)
        : new Date().toISOString().slice(0, 10);

    const result = await understandSearchQuery({ query, availableTopics, currentDateIso });
    if (!result) {
      res.json({ ok: false, intent: null, reason: 'Using local natural-language search fallback.' });
      return;
    }
    res.json({ ok: true, intent: result });
  });

  apiRouter.post('/search/answer', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res, 35)) return;
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const rawSources: unknown[] = Array.isArray(req.body?.sources) ? req.body.sources : [];
    if (!query) {
      res.status(400).json({ error: 'Question query is required.' });
      return;
    }

    const sources = rawSources
      .filter((s: unknown): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
      .slice(0, 8)
      .map((s) => ({
        id: typeof s.id === 'string' ? s.id.slice(0, 120) : '',
        title: typeof s.title === 'string' ? s.title.slice(0, 220) : '',
        domain: typeof s.domain === 'string' ? s.domain.slice(0, 120) : '',
        contentType: typeof s.contentType === 'string' ? s.contentType.slice(0, 40) : 'website',
        summary: typeof s.summary === 'string' ? s.summary.slice(0, 800) : '',
        tags: Array.isArray(s.tags)
          ? s.tags.filter((t: unknown): t is string => typeof t === 'string').slice(0, 8)
          : [],
        notes: typeof s.notes === 'string' ? s.notes.slice(0, 400) : '',
        savedDate: typeof s.savedDate === 'string' ? s.savedDate.slice(0, 20) : '',
        isRead: Boolean(s.isRead),
        isFavorite: Boolean(s.isFavorite),
      }))
      .filter((s) => s.id && s.title);

    const result = await answerLibraryQuestion({ query, sources });
    res.json(result);
  });

  apiRouter.post('/topics/cluster', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res, 15)) return;
    const rawItems: unknown[] = Array.isArray(req.body?.bookmarks) ? req.body.bookmarks : [];
    const bookmarks = rawItems
      .filter((b: unknown): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
      .slice(0, 80)
      .map((b) => ({
        id: typeof b.id === 'string' ? b.id.slice(0, 120) : '',
        title: typeof b.title === 'string' ? b.title.slice(0, 200) : '',
        domain: typeof b.domain === 'string' ? b.domain.slice(0, 120) : '',
        tags: Array.isArray(b.tags)
          ? b.tags.filter((t: unknown): t is string => typeof t === 'string').slice(0, 8)
          : [],
        contentType: typeof b.contentType === 'string' ? b.contentType.slice(0, 40) : 'website',
        summary: typeof b.summary === 'string' ? b.summary.slice(0, 220) : '',
      }))
      .filter((b) => b.id && b.title);

    const result = await generateSmartTopicGroups(bookmarks);
    res.json(result);
  });

  apiRouter.post('/links/check-health', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res, 60)) return;
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Please provide a URL to check.' });
      return;
    }
    try {
      validatePublicUrl(rawUrl);
    } catch (err) {
      res.status(400).json({
        status: 'broken',
        message: err instanceof Error ? err.message : 'Invalid URL.',
      });
      return;
    }
    const result = await safeCheckLinkHealth(rawUrl);
    res.json(result);
  });

  apiRouter.post('/links/synthesize', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res, 15)) return;
    const rawItems: unknown[] = Array.isArray(req.body?.bookmarks) ? req.body.bookmarks : [];
    const focusPrompt =
      typeof req.body?.focusPrompt === 'string' ? req.body.focusPrompt.trim().slice(0, 240) : '';

    const bookmarks = rawItems
      .filter((b: unknown): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
      .slice(0, 12)
      .map((b) => ({
        id: typeof b.id === 'string' ? b.id.slice(0, 120) : '',
        title: typeof b.title === 'string' ? b.title.slice(0, 220) : '',
        domain: typeof b.domain === 'string' ? b.domain.slice(0, 120) : '',
        contentType: typeof b.contentType === 'string' ? b.contentType.slice(0, 40) : 'website',
        tags: Array.isArray(b.tags)
          ? b.tags.filter((t: unknown): t is string => typeof t === 'string').slice(0, 10)
          : [],
        summary: typeof b.summary === 'string' ? b.summary.slice(0, 800) : '',
        keyTakeaways: Array.isArray(b.keyTakeaways)
          ? b.keyTakeaways.filter((k: unknown): k is string => typeof k === 'string').slice(0, 5)
          : [],
        notes: typeof b.notes === 'string' ? b.notes.slice(0, 500) : '',
        highlights: Array.isArray(b.highlights)
          ? b.highlights.filter((h: unknown): h is string => typeof h === 'string').slice(0, 6)
          : [],
      }))
      .filter((b) => b.id && b.title);

    const result = await synthesizeComparisonBrief({ bookmarks, focusPrompt });
    res.json(result);
  });

  // Common JSON error handler
  const apiErrorHandler = (err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const errObj = err as { type?: string; status?: number; statusCode?: number; message?: string };
    const statusCode =
      errObj?.type === 'entity.too.large'
        ? 413
        : typeof errObj?.status === 'number'
        ? errObj.status
        : typeof errObj?.statusCode === 'number'
        ? errObj.statusCode
        : 400;
    const message =
      errObj?.type === 'entity.too.large'
        ? 'Image payload is too large. Please upload or paste a smaller image.'
        : errObj?.type === 'entity.parse.failed'
        ? 'Invalid JSON request body.'
        : errObj?.message || 'Unexpected API error.';
    res.status(statusCode).json({
      status: 'error',
      error: message,
      reason: message,
      detectedContext: '',
      links: [],
    });
  };

  apiRouter.use(apiErrorHandler);

  // Mount router under /api (standard) AND at root (to support serverless functions where /api is rewritten)
  app.use('/api', apiRouter);
  app.use(apiRouter);

  // Top-level error fallback for /api
  app.use('/api', apiErrorHandler);

  return app;
}
