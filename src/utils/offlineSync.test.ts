import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOfflineBookmarkDraft,
  formatOfflineTitle,
  getPendingOfflineSyncBookmarks,
  inferOfflineContentType,
  isNetworkOfflineError,
  shouldRetryOfflineSync,
} from './offlineSync';

test('isNetworkOfflineError distinguishes offline fetch failures from validation errors', () => {
  assert.equal(isNetworkOfflineError(new Error('Invalid URL'), false), true);
  assert.equal(isNetworkOfflineError(new TypeError('Failed to fetch'), true), true);
  assert.equal(isNetworkOfflineError(new TypeError('Cannot read properties of undefined'), true), false);
  assert.equal(isNetworkOfflineError(new TypeError('Load failed'), true), true);
  assert.equal(isNetworkOfflineError(new Error('NetworkError when attempting to fetch resource'), true), true);
  assert.equal(isNetworkOfflineError(new Error('Private or internal network URLs cannot be fetched.'), true), false);
});

test('inferOfflineContentType classifies well-known domains and URL paths locally', () => {
  assert.equal(inferOfflineContentType('https://www.youtube.com/watch?v=abc'), 'video');
  assert.equal(inferOfflineContentType('https://docs.python.org/3/library/'), 'documentation');
  assert.equal(inferOfflineContentType('https://github.com/vercel/next.js'), 'tool');
  assert.equal(inferOfflineContentType('https://linear.app/blog/craft'), 'article');
  assert.equal(inferOfflineContentType('https://example.com'), 'website');
});

test('formatOfflineTitle creates readable title from URL slug and domain', () => {
  assert.equal(
    formatOfflineTitle('https://docs.python.org/3/tutorial/virtual-environments.html', 'docs.python.org'),
    'Virtual Environments — docs.python.org'
  );
  assert.equal(formatOfflineTitle('https://react.dev/', 'react.dev'), 'react.dev');
});

test('buildOfflineBookmarkDraft marks bookmark for automatic sync when reconnected', () => {
  const draft = buildOfflineBookmarkDraft({
    url: 'https://react.dev/learn/escape-hatches',
    normalizedUrl: 'https://react.dev/learn/escape-hatches',
    domain: 'react.dev',
    tags: ['React'],
    note: 'Read on flight',
    nowIso: '2026-12-23T00:00:00.000Z',
  });

  assert.equal(draft.pendingOfflineSync, true);
  assert.equal(draft.extractionStatus, 'partial');
  assert.equal(draft.title, 'Escape Hatches — react.dev');
  assert.deepEqual(draft.tags, ['React']);
  assert.equal(draft.notes, 'Read on flight');

  const pending = getPendingOfflineSyncBookmarks([
    draft,
    { ...draft, id: 'synced-1', pendingOfflineSync: false },
  ]);
  assert.equal(pending.length, 1);
  assert.equal(pending[0].id, draft.id);
});


test('failed webpage previews remain queued for a later offline-sync retry', () => {
  assert.equal(shouldRetryOfflineSync(false), true);
  assert.equal(shouldRetryOfflineSync(true), false);
});
