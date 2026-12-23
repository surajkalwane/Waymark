import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBookmarkletHref, extractUrlsFromText } from './captureUtils';

test('extractUrlsFromText parses multi-line URLs, strips tracking params, and counts duplicates', () => {
  const raw = `
    https://docs.python.org/3/tutorial/index.html?utm_source=x
    https://docs.python.org/3/tutorial/index.html
    Check out [Linear Method](https://linear.app/method).
    http://127.0.0.1:8080/private
  `;

  const parsed = extractUrlsFromText(raw);
  assert.equal(parsed.validUrls.length, 2);
  assert.equal(parsed.validUrls[0].domain, 'docs.python.org');
  assert.equal(parsed.validUrls[1].url, 'https://linear.app/method');
  assert.equal(parsed.duplicateInInputCount, 1);
  assert.equal(parsed.invalidTokens.length, 1);
});

test('extractUrlsFromText handles bare domain lines when no protocol is present', () => {
  const parsed = extractUrlsFromText('react.dev/learn, developer.mozilla.org/en-US/');
  assert.equal(parsed.validUrls.length, 2);
  assert.equal(parsed.validUrls[0].url, 'https://react.dev/learn');
  assert.equal(parsed.validUrls[1].domain, 'developer.mozilla.org');
});

test('buildBookmarkletHref generates encoded javascript URI targeting origin save query param', () => {
  const href = buildBookmarkletHref('https://waymark.example.com/');
  assert.ok(href.startsWith('javascript:'));
  const decoded = decodeURIComponent(href.slice('javascript:'.length));
  assert.ok(decoded.includes('https://waymark.example.com/?save='));
  assert.ok(decoded.includes('encodeURIComponent(u)'));
});
