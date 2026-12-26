import type { Router, Request, Response } from 'express';
import {
  answerLibraryQuestion,
  generateSmartTopicGroups,
  understandSearchQuery,
  synthesizeComparisonBrief,
} from '../gemini';
import { safeCheckLinkHealth, validatePublicUrl } from '../ssrf';
import { asyncHandler } from './asyncHandler';
import type { CheckRateLimit } from './types';

export function registerLibraryAiRoutes(
  router: Router,
  checkRateLimit: CheckRateLimit
): void {
  router.post('/search/understand', asyncHandler(async (req: Request, res: Response) => {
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
  }));

  router.post('/search/answer', asyncHandler(async (req: Request, res: Response) => {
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
  }));

  router.post('/topics/cluster', asyncHandler(async (req: Request, res: Response) => {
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
  }));

  router.post('/links/check-health', asyncHandler(async (req: Request, res: Response) => {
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
  }));

  router.post('/links/synthesize', asyncHandler(async (req: Request, res: Response) => {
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
  }));
}
