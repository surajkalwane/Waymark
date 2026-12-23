import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from './app';

function startTestServer(app: ReturnType<typeof createApp>): Promise<{ server: http.Server; url: string }> {
  return new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to obtain server address'));
        return;
      }
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

test('app responds to GET /api/health and GET /health with health JSON', async () => {
  const app = createApp();
  const { server, url } = await startTestServer(app);

  try {
    const resWithPrefix = await fetch(`${url}/api/health`);
    assert.strictEqual(resWithPrefix.status, 200);
    const dataWithPrefix = await resWithPrefix.json();
    assert.strictEqual(dataWithPrefix.ok, true);
    assert.ok('aiConfigured' in dataWithPrefix);
    assert.ok('textModel' in dataWithPrefix);

    const resWithoutPrefix = await fetch(`${url}/health`);
    assert.strictEqual(resWithoutPrefix.status, 200);
    const dataWithoutPrefix = await resWithoutPrefix.json();
    assert.strictEqual(dataWithoutPrefix.ok, true);
  } finally {
    server.close();
  }
});

test('app responds to GET /api root status info', async () => {
  const app = createApp();
  const { server, url } = await startTestServer(app);

  try {
    const res = await fetch(`${url}/api`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.name, 'Waymark API');
    assert.strictEqual(data.status, 'online');
  } finally {
    server.close();
  }
});

test('app validates missing URL in POST /api/links/preview and /links/preview', async () => {
  const app = createApp();
  const { server, url } = await startTestServer(app);

  try {
    const resWithPrefix = await fetch(`${url}/api/links/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.strictEqual(resWithPrefix.status, 400);
    const jsonWithPrefix = await resWithPrefix.json();
    assert.ok(jsonWithPrefix.error.includes('Please provide a URL to fetch'));

    const resWithoutPrefix = await fetch(`${url}/links/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.strictEqual(resWithoutPrefix.status, 400);
    const jsonWithoutPrefix = await resWithoutPrefix.json();
    assert.ok(jsonWithoutPrefix.error.includes('Please provide a URL to fetch'));
  } finally {
    server.close();
  }
});

test('app rejects invalid image extraction payload with 400', async () => {
  const app = createApp();
  const { server, url } = await startTestServer(app);

  try {
    const res = await fetch(`${url}/api/links/extract-from-image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mimeType: 'application/pdf', base64Data: 'AAAA' }),
    });
    assert.strictEqual(res.status, 400);
    const json = await res.json();
    assert.strictEqual(json.status, 'error');
    assert.ok(typeof json.reason === 'string');
  } finally {
    server.close();
  }
});
