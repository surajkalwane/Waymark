import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isSupportedImageFile,
  mergeExtractedLinksWithLibrary,
  parseDataUrlImage,
} from './imageCapture';

test('isSupportedImageFile allows raster screenshots and rejects SVGs or documents', () => {
  assert.equal(isSupportedImageFile({ type: 'image/png', name: 'shot.png' }), true);
  assert.equal(isSupportedImageFile({ type: 'image/jpeg', name: 'photo.jpg' }), true);
  assert.equal(isSupportedImageFile({ type: '', name: 'capture.webp' }), true);
  assert.equal(isSupportedImageFile({ type: 'image/svg+xml', name: 'vector.svg' }), false);
  assert.equal(isSupportedImageFile({ type: 'application/pdf', name: 'doc.pdf' }), false);
});

test('parseDataUrlImage extracts mime type and base64 body cleanly', () => {
  const parsed = parseDataUrlImage('data:image/jpg;base64,QUJDREVGRw==');
  assert.deepEqual(parsed, {
    mimeType: 'image/jpeg',
    base64Data: 'QUJDREVGRw==',
  });
  assert.equal(parseDataUrlImage('https://example.com/a.png'), null);
});

test('mergeExtractedLinksWithLibrary annotates duplicates and deduplicates normalized URLs', () => {
  const existing = new Set(['https://react.dev/learn']);
  const result = mergeExtractedLinksWithLibrary(
    [
      {
        url: 'https://www.react.dev/learn/?utm_source=twitter',
        domain: 'react.dev',
        title: 'Learn React',
        confidence: 'exact',
        note: 'Top browser tab',
      },
      {
        url: 'https://react.dev/learn',
        domain: 'react.dev',
        title: 'Learn React Duplicate',
        confidence: 'exact',
        note: 'Address bar',
      },
      {
        url: 'https://developer.mozilla.org/en-US/docs/Web/API',
        domain: 'developer.mozilla.org',
        title: 'MDN Web APIs',
        confidence: 'inferred',
        note: 'Referenced on slide',
      },
    ],
    existing
  );

  assert.equal(result.length, 2);
  assert.equal(result[0].alreadySaved, true);
  assert.equal(result[1].alreadySaved, false);
  assert.equal(result[1].domain, 'developer.mozilla.org');
});
