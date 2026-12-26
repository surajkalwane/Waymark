import express, { type Router, type Request, type Response } from 'express';
import { extractLinksFromImageWithGemini } from '../gemini';
import { parseImageUploadPayload } from '../imageLinks';
import { asyncHandler } from './asyncHandler';
import type { CheckRateLimit } from './types';

export function registerImageExtractionRoutes(
  router: Router,
  checkRateLimit: CheckRateLimit
): void {
  // Dedicated multimodal image link extraction endpoint (mounted before global 512kb JSON limit)
  router.post(
    '/links/extract-from-image',
    express.json({ limit: '6mb' }),
    asyncHandler(async (req: Request, res: Response) => {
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
    })
  );
}
