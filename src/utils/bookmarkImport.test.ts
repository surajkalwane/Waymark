import assert from 'node:assert/strict';
import test from 'node:test';
import type { Bookmark } from '../types/bookmark';
import type { ImportedBookmarkDraft } from './importExport';
import { buildImportedBookmarkRecords } from './bookmarkImport';

function makeExisting(url: string, normalizedUrl: string): Bookmark {
  return {
    id: 'existing',
    url,
    normalizedUrl,
    domain: 'example.com',
    title: 'Existing bookmark',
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
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    lastViewedAt: null,
    analysisSource: 'unavailable',
    extractionStatus: 'ok',
  };
}

function makeDraft(overrides: Partial<ImportedBookmarkDraft> = {}): ImportedBookmarkDraft {
  return {
    url: 'https://example.com/new',
    normalizedUrl: 'https://example.com/new',
    domain: 'example.com',
    title: 'New bookmark',
    description: 'A description',
    summary: null,
    tags: ['Research'],
    contentType: 'article',
    keyTakeaways: ['One point'],
    suggestedSearchPhrases: ['related topic'],
    notes: 'Keep this',
    isRead: true,
    isFavorite: true,
    createdAt: '2026-02-01T00:00:00.000Z',
    ...overrides,
  };
}

test('imports unique drafts ahead of existing bookmarks without mutating inputs', () => {
  const existing = [makeExisting('https://example.com/old', 'https://example.com/old')];
  const draft = makeDraft();
  let nextId = 0;

  const result = buildImportedBookmarkRecords(existing, [draft], '2026-03-01T00:00:00.000Z', () => `import-${++nextId}`);

  assert.equal(result.importedCount, 1);
  assert.equal(result.duplicates, 0);
  assert.deepEqual(result.bookmarks.map((bookmark) => bookmark.id), ['import-1', 'existing']);
  assert.equal(result.bookmarks[0].updatedAt, '2026-03-01T00:00:00.000Z');
  assert.equal(result.bookmarks[0].analysisSource, 'unavailable');
  assert.equal(result.bookmarks[0].extractionStatus, 'ok');
  assert.equal(result.bookmarks[0].favicon, 'https://www.google.com/s2/favicons?domain=example.com&sz=64');
  assert.equal(existing.length, 1);
  assert.equal(existing[0].id, 'existing');
});

test('skips existing and repeated imported URLs', () => {
  const existing = [makeExisting('https://example.com/old', 'https://example.com/old')];
  const drafts = [
    makeDraft({ url: 'https://example.com/old', normalizedUrl: 'https://example.com/old' }),
    makeDraft(),
    makeDraft({ title: 'Duplicate in same file' }),
  ];

  const result = buildImportedBookmarkRecords(existing, drafts, 'now', () => 'new-id');

  assert.equal(result.importedCount, 1);
  assert.equal(result.duplicates, 2);
  assert.deepEqual(result.bookmarks.map((bookmark) => bookmark.id), ['new-id', 'existing']);
});

test('marks imports with a summary as manually analyzed', () => {
  const result = buildImportedBookmarkRecords([], [makeDraft({ summary: 'Saved summary' })], 'now', () => 'with-summary');
  assert.equal(result.bookmarks[0].analysisSource, 'manual');
  assert.equal(result.bookmarks[0].summary, 'Saved summary');
});

test('returns the original bookmark list when every draft is a duplicate', () => {
  const existing = [makeExisting('https://example.com/new', 'https://example.com/new')];
  const result = buildImportedBookmarkRecords(existing, [makeDraft()], 'now', () => 'unused');
  assert.equal(result.bookmarks, existing);
  assert.equal(result.importedCount, 0);
  assert.equal(result.duplicates, 1);
});
