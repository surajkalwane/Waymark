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

test('app responds to GET /api/health with health JSON', async () => {
  const app = createApp();
  const { server, url } = await startTestServer(app);

  try {
    const res = await fetch(`${url}/api/health`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.ok, true);
    assert.ok('aiConfigured' in data);
    assert.ok('textModel' in data);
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

test('app validates missing URL in POST /api/links/preview', async () => {
  const app = createApp();
  const { server, url } = await startTestServer(app);

  try {
    const res = await fetch(`${url}/api/links/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.strictEqual(res.status, 400);
    const json = await res.json();
    assert.ok(json.error.includes('Please provide a URL to fetch'));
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

test('app rejects oversized embedding text before calling the AI provider', async () => {
  const app = createApp();
  const { server, url } = await startTestServer(app);

  try {
    const res = await fetch(`${url}/api/links/embed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'x'.repeat(6001) }),
    });
    assert.equal(res.status, 400);
    const json = await res.json();
    assert.equal(json.error, 'Embedding text must be 6,000 characters or fewer.');
  } finally {
    server.close();
  }
});

test('app rate-limits repeated AI analysis requests', async () => {
  const app = createApp();
  const { server, url } = await startTestServer(app);

  try {
    let lastStatus = 0;
    for (let i = 0; i < 31; i += 1) {
      const res = await fetch(`${url}/api/links/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      lastStatus = res.status;
    }
    assert.equal(lastStatus, 429);
  } finally {
    server.close();
  }
});
