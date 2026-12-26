import test from 'node:test';
import assert from 'node:assert/strict';
import express, { type Express } from 'express';
import http from 'node:http';
import { apiErrorHandler } from './apiErrorHandler';
import { asyncHandler } from './routes/asyncHandler';

function startTestServer(app: Express): Promise<{ server: http.Server; url: string }> {
  return new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('Failed to obtain server address'));
        return;
      }
      resolve({ server, url: `http://127.0.0.1:${address.port}` });
    });
  });
}

test('async route rejections reach the API error handler without exposing internals', async () => {
  const app = express();
  app.get(
    '/failure',
    asyncHandler(async () => {
      throw new Error('private provider response and internal details');
    })
  );
  app.use(apiErrorHandler);

  const { server, url } = await startTestServer(app);
  try {
    const response = await fetch(`${url}/failure`);
    assert.equal(response.status, 500);
    const body = await response.json();
    assert.equal(body.status, 'error');
    assert.equal(body.error, 'Unexpected API error.');
    assert.equal(body.reason, 'Unexpected API error.');
    assert.equal(JSON.stringify(body).includes('private provider response'), false);
  } finally {
    server.close();
  }
});

test('API error handler preserves known client error status codes', async () => {
  const app = express();
  app.get('/bad-request', (_req, _res, next) => {
    const error = new Error('Invalid request') as Error & { status: number };
    error.status = 422;
    next(error);
  });
  app.use(apiErrorHandler);

  const { server, url } = await startTestServer(app);
  try {
    const response = await fetch(`${url}/bad-request`);
    assert.equal(response.status, 422);
    const body = await response.json();
    assert.equal(body.error, 'Invalid request');
  } finally {
    server.close();
  }
});
