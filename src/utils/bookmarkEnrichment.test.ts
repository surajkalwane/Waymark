import test from 'node:test';
import assert from 'node:assert/strict';
import type { Bookmark } from '../types/bookmark';
import { getUnenrichedBookmarks } from './bookmarkEnrichment';

function makeBookmark(overrides: Partial<Bookmark> = {}): Bookmark {
  return {
    id: 'bookmark-1',
    url: 'https://example.com',
    normalizedUrl: 'https://example.com',
    domain: 'example.com',
    title: 'Example',
    description: '',
    summary: 'A saved summary',
    thumbnail: null,
    favicon: null,
    tags: [],
    contentType: 'article',
    keyTakeaways: [],
    suggestedSearchPhrases: [],
    notes: '',
    isRead: false,
    isFavorite: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    lastViewedAt: null,
    analysisSource: 'ai',
    extractionStatus: 'ok',
    ...overrides,
  };
}

test('skips work that is already running or cannot be enriched', () => {
  const bookmarks = [
    makeBookmark({ id: 'analyzing', analysisStatus: 'analyzing', summary: null }),
    makeBookmark({ id: 'analysis-failed', analysisStatus: 'failed', summary: null }),
    makeBookmark({ id: 'extraction-failed', extractionStatus: 'failed', summary: null }),
    makeBookmark({ id: 'unavailable-warning', analysisSource: 'unavailable', analysisWarning: 'Blocked' }),
    makeBookmark({ id: 'unavailable-retry', analysisSource: 'unavailable', analysisWarning: null }),
  ];
  assert.deepEqual(
    getUnenrichedBookmarks(bookmarks, false).map((item) => item.id),
    ['unavailable-retry']
  );
});

test('includes bookmarks without an AI summary', () => {
  const bookmarks = [
    makeBookmark({ id: 'manual', analysisSource: 'manual' }),
    makeBookmark({ id: 'missing-summary', summary: null }),
    makeBookmark({ id: 'complete-ai' }),
    makeBookmark({ id: 'complete-starter', analysisSource: 'starter' }),
  ];
  assert.deepEqual(
    getUnenrichedBookmarks(bookmarks, false).map((item) => item.id),
    ['manual', 'missing-summary']
  );
});

test('requires embeddings only when semantic search is enabled', () => {
  const bookmarks = [
    makeBookmark({ id: 'missing-embedding', embedding: null }),
    makeBookmark({ id: 'has-embedding', embedding: [0.1, 0.2] }),
  ];
  assert.deepEqual(
    getUnenrichedBookmarks(bookmarks, true).map((item) => item.id),
    ['missing-embedding']
  );
  assert.deepEqual(getUnenrichedBookmarks(bookmarks, false), []);
});
