import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractDomain,
  isSafeHttpHref,
  normalizeUrlForDedup,
  validateAndPrepareUrl,
} from './urlUtils';

test('normalizeUrlForDedup strips tracking params, hash, www, and trailing slash', () => {
  const a = normalizeUrlForDedup('https://www.Example.com/post/?utm_source=twitter&b=2&a=1#section');
  const b = normalizeUrlForDedup('http://example.com/post?a=1&b=2&fbclid=xyz');
  assert.equal(a, b);
  assert.equal(a, 'https://example.com/post?a=1&b=2');
});

test('validateAndPrepareUrl accepts valid domain without protocol and rejects invalid inputs', () => {
  const ok = validateAndPrepareUrl('docs.python.org/3/');
  assert.equal(ok.valid, true);
  assert.equal(ok.url, 'https://docs.python.org/3/');
  assert.equal(ok.domain, 'docs.python.org');

  const empty = validateAndPrepareUrl('   ');
  assert.equal(empty.valid, false);
  assert.match(empty.error || '', /https:\/\//i);

  const badScheme = validateAndPrepareUrl('javascript:alert(1)');
  assert.equal(badScheme.valid, false);

  const localAddr = validateAndPrepareUrl('http://127.0.0.1:8080/admin');
  assert.equal(localAddr.valid, false);
  assert.match(localAddr.error || '', /private|local/i);

  assert.equal(validateAndPrepareUrl('http://127.0.0.2/admin').valid, false);
  assert.equal(validateAndPrepareUrl('http://100.64.0.1/status').valid, false);
  assert.equal(validateAndPrepareUrl('http://[::ffff:127.0.0.1]/').valid, false);
  assert.equal(validateAndPrepareUrl('https://user:pass@example.com/').valid, false);

  const privateLan = validateAndPrepareUrl('http://192.168.1.10/settings');
  assert.equal(privateLan.valid, false);
});

test('isSafeHttpHref allows only http/https schemes', () => {
  assert.equal(isSafeHttpHref('https://example.com'), true);
  assert.equal(isSafeHttpHref('http://example.org/test'), true);
  assert.equal(isSafeHttpHref('javascript:void(0)'), false);
  assert.equal(isSafeHttpHref('data:text/html,<h1>hi</h1>'), false);
  assert.equal(isSafeHttpHref(''), false);
});

test('extractDomain strips www prefix and lowercases host', () => {
  assert.equal(extractDomain('https://WWW.GitHub.com/features'), 'github.com');
  assert.equal(extractDomain('not a url'), '');
});
