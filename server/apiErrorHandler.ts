import type { ErrorRequestHandler } from 'express';

export const apiErrorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  const error = err as {
    type?: string;
    status?: number;
    statusCode?: number;
    message?: string;
  };

  const suppliedStatus =
    typeof error?.status === 'number'
      ? error.status
      : typeof error?.statusCode === 'number'
      ? error.statusCode
      : null;

  const statusCode =
    error?.type === 'entity.too.large'
      ? 413
      : error?.type === 'entity.parse.failed'
      ? 400
      : suppliedStatus !== null && suppliedStatus >= 400 && suppliedStatus <= 599
      ? suppliedStatus
      : 500;

  const message =
    error?.type === 'entity.too.large'
      ? 'Image payload is too large. Please upload or paste a smaller image.'
      : error?.type === 'entity.parse.failed'
      ? 'Invalid JSON request body.'
      : statusCode >= 500
      ? 'Unexpected API error.'
      : error?.message || 'Request failed.';

  res.status(statusCode).json({
    status: 'error',
    error: message,
    reason: message,
    detectedContext: '',
    links: [],
  });
};
