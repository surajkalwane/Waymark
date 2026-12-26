import type { Router, Request, Response } from 'express';
import {
  analyzeWebpageContent,
  generateTextEmbedding,
} from '../gemini';
import { extractWebpageMetadata, detectContentTypeHint, type ContentTypeCategory } from '../extractor';
import { safeFetchWebpage, validatePublicUrl } from '../ssrf';
import { asyncHandler } from './asyncHandler';
import type { CheckRateLimit } from './types';

const MAX_EMBEDDING_TEXT_LENGTH = 6000;

export function registerLinkCaptureRoutes(
  router: Router,
  checkRateLimit: CheckRateLimit
): void {
  router.post('/links/preview', asyncHandler(async (req: Request, res: Response) => {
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
  }));

  router.post('/links/analyze', asyncHandler(async (req: Request, res: Response) => {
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
  }));

  router.post('/links/embed', asyncHandler(async (req: Request, res: Response) => {
    if (!checkRateLimit(req, res, 45)) return;
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) {
      res.status(400).json({ error: 'Text is required to generate an embedding.' });
      return;
    }
    if (text.length > MAX_EMBEDDING_TEXT_LENGTH) {
      res.status(400).json({
        error: `Embedding text must be ${MAX_EMBEDDING_TEXT_LENGTH.toLocaleString('en-US')} characters or fewer.`,
      });
      return;
    }
    const result = await generateTextEmbedding(text);
    res.json(result);
  }));
}
