import test from 'node:test';
import assert from 'node:assert/strict';
import type { Bookmark } from '../types/bookmark';
import {
  estimateReadingMinutes,
  findDuplicateTagCandidates,
  selectResurfacedBookmarks,
} from './libraryInsights';

function makeBookmark(overrides: Partial<Bookmark>): Bookmark {
  const now = new Date('2026-12-23T10:00:00.000Z').toISOString();
  return {
    id: 'bm-1',
    url: 'https://example.com',
    normalizedUrl: 'https://example.com',
    domain: 'example.com',
    title: 'Example',
    description: '',
    summary: 'Summary',
    thumbnail: null,
    favicon: null,
    tags: [],
    contentType: 'article',
    keyTakeaways: [],
    suggestedSearchPhrases: [],
    notes: '',
    isRead: false,
    isFavorite: false,
    createdAt: now,
    updatedAt: now,
    lastViewedAt: null,
    analysisSource: 'ai',
    extractionStatus: 'ok',
    ...overrides,
  };
}

test('selectResurfacedBookmarks prioritizes older unread and forgotten favorites while skipping recently opened links', () => {
  const nowMs = new Date('2026-12-23T12:00:00.000Z').getTime();
  const bookmarks: Bookmark[] = [
    makeBookmark({
      id: 'recent-view',
      createdAt: '2026-11-10T12:00:00.000Z',
      lastViewedAt: '2026-12-22T18:00:00.000Z', // viewed <48h ago
      isRead: false,
    }),
    makeBookmark({
      id: 'old-unread',
      createdAt: '2026-12-01T12:00:00.000Z',
      isRead: false,
    }),
    makeBookmark({
      id: 'old-favorite',
      createdAt: '2026-11-15T12:00:00.000Z',
      lastViewedAt: '2026-11-20T12:00:00.000Z',
      isRead: true,
      isFavorite: true,
    }),
  ];

  const picked = selectResurfacedBookmarks(bookmarks, nowMs, 3);
  assert.deepEqual(
    picked.map((p) => p.bookmark.id),
    ['old-unread', 'old-favorite']
  );
  assert.match(picked[0].reason, /Unread · Saved \d+d ago/);
  assert.match(picked[1].reason, /Favorite · Revisit/);
});

test('findDuplicateTagCandidates catches synonyms, singular/plural, and formatting variants', () => {
  const bookmarks: Bookmark[] = [
    makeBookmark({ id: '1', tags: ['AI', 'Developer Tools', 'web-dev'] }),
    makeBookmark({ id: '2', tags: ['Artificial Intelligence', 'Developer Tool', 'Web Dev'] }),
    makeBookmark({ id: '3', tags: ['Artificial Intelligence'] }),
  ];

  const candidates = findDuplicateTagCandidates(bookmarks);
  assert.ok(candidates.some((c) => c.sourceTag === 'AI' && c.targetTag === 'Artificial Intelligence'));
  assert.ok(candidates.some((c) => c.sourceTag === 'Developer Tool' && c.targetTag === 'Developer Tools'));
  assert.ok(candidates.some((c) => c.reason === 'Abbreviation / synonym match' || c.reason === 'Formatting / spacing variant'));
});

test('estimateReadingMinutes computes rounded reading time with a 1-minute floor', () => {
  assert.equal(estimateReadingMinutes('short text'), 1);
  assert.equal(estimateReadingMinutes('word '.repeat(450)), 2);
});
