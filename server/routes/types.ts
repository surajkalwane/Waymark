import type { Request, Response } from 'express';

export type CheckRateLimit = (
  req: Request,
  res: Response,
  maxPerMinute?: number
) => boolean;
