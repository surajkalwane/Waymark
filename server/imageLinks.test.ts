import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeImageMimeType,
  parseImageUploadPayload,
  sanitizeExtractedImageLinks,
} from './imageLinks';

test('normalizeImageMimeType normalizes image/jpg and strips charset params', () => {
  assert.equal(normalizeImageMimeType('IMAGE/JPG; charset=utf-8'), 'image/jpeg');
  assert.equal(normalizeImageMimeType('image/png'), 'image/png');
});

test('parseImageUploadPayload accepts valid PNG base64 and data URLs', () => {
  const tinyPngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  const res1 = parseImageUploadPayload({
    mimeType: 'image/png',
    base64Data: tinyPngBase64,
  });
  assert.equal(res1.ok, true);
  if (res1.ok) {
    assert.equal(res1.mimeType, 'image/png');
    assert.ok(res1.byteLength > 20);
  }

  const res2 = parseImageUploadPayload({
    base64Data: `data:image/jpg;base64,${tinyPngBase64}`,
  });
  assert.equal(res2.ok, true);
  if (res2.ok) {
    assert.equal(res2.mimeType, 'image/jpeg');
  }
});

test('parseImageUploadPayload rejects unsupported MIME types and malformed base64', () => {
  const badMime = parseImageUploadPayload({
    mimeType: 'image/svg+xml',
    base64Data: 'PHN2Zz48L3N2Zz4=',
  });
  assert.equal(badMime.ok, false);

  const badBase64 = parseImageUploadPayload({
    mimeType: 'image/png',
    base64Data: 'not valid base64!!',
  });
  assert.equal(badBase64.ok, false);
});

test('sanitizeExtractedImageLinks validates, normalizes, deduplicates, and blocks SSRF targets', () => {
  const cleaned = sanitizeExtractedImageLinks([
    {
      url: 'https://docs.python.org/3/library/',
      title: 'Python Docs',
      confidence: 'exact',
      note: 'Shown in browser bar',
    },
    {
      url: 'http://www.docs.python.org/3/library/',
      title: 'Duplicate Python Docs',
      confidence: 'exact',
      note: 'Duplicate normalized entry',
    },
    {
      url: 'github.com/vercel/next.js.',
      title: 'Next.js Repo',
      confidence: 'inferred',
      note: 'Mentioned in slide',
    },
    {
      url: 'http://127.0.0.1:8080/admin',
      title: 'Localhost',
      confidence: 'exact',
      note: 'Should be blocked',
    },
    {
      url: 'http://169.254.169.254/latest/meta-data/',
      title: 'Metadata IP',
      confidence: 'exact',
      note: 'Should be blocked',
    },
    {
      url: 'javascript:alert(1)',
      title: 'XSS scheme',
      confidence: 'exact',
      note: 'Should be blocked',
    },
  ]);

  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0].url, 'https://docs.python.org/3/library/');
  assert.equal(cleaned[0].domain, 'docs.python.org');
  assert.equal(cleaned[0].confidence, 'exact');

  assert.equal(cleaned[1].url, 'https://github.com/vercel/next.js');
  assert.equal(cleaned[1].confidence, 'inferred');
});
