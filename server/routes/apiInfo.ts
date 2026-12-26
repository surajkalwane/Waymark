import type { Router, Request, Response } from 'express';
import { AI_MODELS, isGeminiConfigured } from '../gemini';

export function registerApiInfoRoutes(router: Router): void {
  // Root endpoint for /api
  router.get('/', (_req: Request, res: Response) => {
    res.json({
      name: 'Waymark API',
      status: 'online',
      version: '1.0.0',
      aiConfigured: isGeminiConfigured(),
    });
  });


  router.get('/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      aiConfigured: isGeminiConfigured(),
      textModel: AI_MODELS.textModel,
      embeddingModel: AI_MODELS.embeddingModel,
    });
  });


}
