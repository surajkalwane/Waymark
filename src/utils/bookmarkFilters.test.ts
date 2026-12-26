import assert from 'node:assert/strict';
import test from 'node:test';
import type { Bookmark } from '../types/bookmark';
import { getDisplayedBookmarks } from './bookmarkFilters';

function makeBookmark(
  id: string,
  options: Partial<Bookmark> = {}
): Bookmark {
  return {
    id,
    url: `https://example.com/${id}`,
    normalizedUrl: `https://example.com/${id}`,
    domain: 'example.com',
    title: id,
    description: '',
    summary: null,
    thumbnail: null,
    favicon: null,
    tags: [],
    contentType: 'website',
    keyTakeaways: [],
    suggestedSearchPhrases: [],
    notes: '',
    isRead: false,
    isFavorite: false,
    createdAt: '2026-06-20T00:00:00.000Z',
    updatedAt: '2026-06-20T00:00:00.000Z',
    lastViewedAt: null,
    analysisSource: 'manual',
    extractionStatus: 'ok',
    ...options,
  };
}

const defaults = {
  activeNav: 'all' as const,
  activeSmartGroup: null,
  filterTopic: 'all',
  filterType: 'all' as const,
  filterDomain: 'all',
  filterReadStatus: 'all' as const,
  filterDateRange: 'all' as const,
  activeIntent: null,
  searchInput: '',
  sortBy: 'newest' as const,
};

test('getDisplayedBookmarks applies combined library filters and quick search', () => {
  const bookmarks = [
    makeBookmark('react', { title: 'React guide', tags: ['AI'], contentType: 'article', isRead: false }),
    makeBookmark('css', { title: 'CSS guide', tags: ['Design'], contentType: 'article', isRead: false }),
    makeBookmark('read', { title: 'React archive', tags: ['AI'], contentType: 'article', isRead: true }),
  ];
  const result = getDisplayedBookmarks({
    ...defaults,
    bookmarks,
    filterTopic: 'ai',
    filterType: 'article',
    filterReadStatus: 'unread',
    searchInput: 'react',
  });
  assert.deepEqual(result.map((item) => item.bookmark.id), ['react']);
});

test('library-only filters do not leak into dashboard results', () => {
  const bookmarks = [
    makeBookmark('a', { tags: ['Work'] }),
    makeBookmark('b', { tags: ['Study'] }),
  ];
  const result = getDisplayedBookmarks({
    ...defaults,
    bookmarks,
    activeNav: 'dashboard',
    filterTopic: 'work',
  });
  assert.deepEqual(result.map((item) => item.bookmark.id), ['a', 'b']);
});

test('favorites and reading-list navigation apply their own membership filters', () => {
  const bookmarks = [
    makeBookmark('favorite', { isFavorite: true }),
    makeBookmark('read', { isRead: true }),
    makeBookmark('unread', { isRead: false }),
  ];
  const favorites = getDisplayedBookmarks({ ...defaults, bookmarks, activeNav: 'favorites' });
  const readingList = getDisplayedBookmarks({ ...defaults, bookmarks, activeNav: 'reading-list' });
  assert.deepEqual(favorites.map((item) => item.bookmark.id), ['favorite']);
  assert.deepEqual(readingList.map((item) => item.bookmark.id), ['favorite', 'unread']);
});

test('date range filtering uses the supplied clock for deterministic results', () => {
  const bookmarks = [
    makeBookmark('recent', { createdAt: '2026-06-20T00:00:00.000Z' }),
    makeBookmark('old', { createdAt: '2026-06-01T00:00:00.000Z' }),
  ];
  const result = getDisplayedBookmarks({
    ...defaults,
    bookmarks,
    filterDateRange: '7d',
    now: new Date('2026-06-25T00:00:00.000Z'),
  });
  assert.deepEqual(result.map((item) => item.bookmark.id), ['recent']);
});

test('sort by title orders results alphabetically', () => {
  const bookmarks = [makeBookmark('z', { title: 'Zebra' }), makeBookmark('a', { title: 'Apple' })];
  const result = getDisplayedBookmarks({ ...defaults, bookmarks, sortBy: 'title' });
  assert.deepEqual(result.map((item) => item.bookmark.id), ['a', 'z']);
});
