import assert from 'node:assert/strict';
import test from 'node:test';
import type { Bookmark } from '../types/bookmark';
import {
  addTagToBookmarks,
  dedupeTagsCaseInsensitive,
  deleteBookmarksByIds,
  markBookmarksRead,
  mergeBookmarkTags,
  removeBookmarkTag,
  renameBookmarkTag,
  markBookmarkViewed,
  toggleBookmarkFavorite,
  toggleBookmarkRead,
  updateBookmarkHighlights,
} from './bookmarkMutations';

function makeBookmark(id: string, tags: string[] = []): Bookmark {
  return {
    id, url: `https://example.com/${id}`, normalizedUrl: `https://example.com/${id}`,
    domain: 'example.com', title: id, description: '', summary: null, thumbnail: null,
    favicon: null, tags, contentType: 'website', keyTakeaways: [], suggestedSearchPhrases: [],
    notes: '', isRead: false, isFavorite: false, createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z', lastViewedAt: null, analysisSource: 'manual',
    extractionStatus: 'ok',
  };
}

test('dedupeTagsCaseInsensitive trims, removes blanks and keeps first casing', () => {
  assert.deepEqual(dedupeTagsCaseInsensitive([' AI ', 'ai', '', 'Research', 'research']), ['AI', 'Research']);
});

test('markBookmarksRead updates only selected bookmarks', () => {
  const input = [makeBookmark('a'), makeBookmark('b')];
  const result = markBookmarksRead(input, ['b'], true, 'now');
  assert.equal(result[0].isRead, false);
  assert.equal(result[1].isRead, true);
  assert.equal(result[1].updatedAt, 'now');
});

test('addTagToBookmarks adds a trimmed tag without case-insensitive duplicates', () => {
  const input = [makeBookmark('a', ['AI']), makeBookmark('b')];
  const result = addTagToBookmarks(input, ['a', 'b'], ' ai ', 'now');
  assert.deepEqual(result[0].tags, ['AI']);
  assert.deepEqual(result[1].tags, ['ai']);
  assert.equal(result[1].updatedAt, 'now');
});

test('deleteBookmarksByIds removes only selected bookmarks', () => {
  assert.deepEqual(deleteBookmarksByIds([makeBookmark('a'), makeBookmark('b')], ['a']).map((b) => b.id), ['b']);
});

test('renameBookmarkTag deduplicates tags after case-insensitive rename', () => {
  const result = renameBookmarkTag([makeBookmark('a', ['Work', 'work', 'Study'])], 'WORK', 'Projects', 'now');
  assert.deepEqual(result[0].tags, ['Projects', 'Study']);
  assert.equal(result[0].updatedAt, 'now');
});

test('removeBookmarkTag removes matching tags case-insensitively', () => {
  const result = removeBookmarkTag([makeBookmark('a', ['Work', 'Study'])], 'wOrK', 'now');
  assert.deepEqual(result[0].tags, ['Study']);
});

test('mergeBookmarkTags returns affected count and removes duplicate target tags', () => {
  const result = mergeBookmarkTags([makeBookmark('a', ['Work', 'Projects']), makeBookmark('b', ['Study'])], 'work', 'Projects', 'now');
  assert.equal(result.affected, 1);
  assert.deepEqual(result.bookmarks[0].tags, ['Projects']);
  assert.deepEqual(result.bookmarks[1].tags, ['Study']);
});

test('toggleBookmarkFavorite and toggleBookmarkRead update only the matching record', () => {
  const input = [makeBookmark('a'), makeBookmark('b')];
  const favoriteResult = toggleBookmarkFavorite(input, 'a', 'favorite-time');
  const readResult = toggleBookmarkRead(input, 'b', 'read-time');

  assert.equal(favoriteResult[0].isFavorite, true);
  assert.equal(favoriteResult[0].updatedAt, 'favorite-time');
  assert.equal(favoriteResult[1], input[1]);
  assert.equal(readResult[0], input[0]);
  assert.equal(readResult[1].isRead, true);
  assert.equal(readResult[1].updatedAt, 'read-time');
  assert.equal(input[0].isFavorite, false);
  assert.equal(input[1].isRead, false);
});

test('markBookmarkViewed updates lastViewedAt without changing updatedAt', () => {
  const input = [makeBookmark('a'), makeBookmark('b')];
  const result = markBookmarkViewed(input, 'b', 'viewed-time');

  assert.equal(result[0], input[0]);
  assert.equal(result[1].lastViewedAt, 'viewed-time');
  assert.equal(result[1].updatedAt, input[1].updatedAt);
  assert.equal(input[1].lastViewedAt, null);
});

test('updateBookmarkHighlights replaces highlights and updates the record timestamp', () => {
  const input = [makeBookmark('a'), makeBookmark('b')];
  const highlights = [{ id: 'highlight-1', text: 'Important passage', createdAt: 'now' }];
  const result = updateBookmarkHighlights(input, 'a', highlights, 'updated-time');

  assert.deepEqual(result[0].highlights, highlights);
  assert.equal(result[0].updatedAt, 'updated-time');
  assert.equal(result[1], input[1]);
  assert.equal(input[0].highlights, undefined);
});
