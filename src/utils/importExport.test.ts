import test from 'node:test';
import assert from 'node:assert/strict';
import type { Bookmark } from '../types/bookmark';
import {
  exportBookmarksToCsv,
  exportBookmarksToJson,
  parseImportedBookmarks,
} from './importExport';

const sample: Bookmark[] = [
  {
    id: 'b1',
    url: 'https://example.com/guide?utm_source=news',
    normalizedUrl: 'https://example.com/guide',
    domain: 'example.com',
    title: '=SUM(1,2) Guide, "Annotated"',
    description: 'Desc',
    summary: 'Concise summary.',
    thumbnail: null,
    favicon: null,
    tags: ['Design', 'Productivity'],
    contentType: 'article',
    keyTakeaways: ['Point 1'],
    suggestedSearchPhrases: ['design guide'],
    notes: 'Personal note',
    isRead: true,
    isFavorite: true,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    lastViewedAt: null,
    analysisSource: 'ai',
    extractionStatus: 'ok',
  },
];

test('JSON export and import round-trip preserves key bookmark fields', () => {
  const json = exportBookmarksToJson(sample);
  const parsed = parseImportedBookmarks(json);
  assert.equal(parsed.format, 'json');
  assert.equal(parsed.error, undefined);
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0].normalizedUrl, 'https://example.com/guide');
  assert.equal(parsed.items[0].isFavorite, true);
  assert.deepEqual(parsed.items[0].tags, ['Design', 'Productivity']);
});

test('CSV export neutralizes formula injection and escapes quotes/commas', () => {
  const csv = exportBookmarksToCsv(sample);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[1].startsWith('"\'=SUM(1,2) Guide, ""Annotated"""'));
});

test('Netscape HTML bookmark import extracts links, dates, and tags and skips invalid URLs', () => {
  const html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
  <DL><p>
    <DT><A HREF="https://docs.python.org/3/" ADD_DATE="1700000000" TAGS="python,docs">Python Docs</A>
    <DT><A HREF="javascript:alert(1)">Bad Link</A>
    <DT><A HREF="http://localhost:3000/secret">Local Link</A>
  </DL><p>`;
  const parsed = parseImportedBookmarks(html);
  assert.equal(parsed.format, 'html');
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.skippedInvalid, 2);
  assert.equal(parsed.items[0].title, 'Python Docs');
  assert.deepEqual(parsed.items[0].tags, ['python', 'docs']);
});

test('Bookmark import falls back safely when ADD_DATE overflows or JSON createdAt is invalid', () => {
  const html = `<DL><p><DT><A HREF="https://react.dev/" ADD_DATE="99999999999999999999">React</A></DL>`;
  const htmlParsed = parseImportedBookmarks(html);
  assert.equal(htmlParsed.items.length, 1);
  assert.ok(!Number.isNaN(Date.parse(htmlParsed.items[0].createdAt)));

  const jsonParsed = parseImportedBookmarks(
    JSON.stringify([{ url: 'https://react.dev/', createdAt: 'not-a-date' }])
  );
  assert.equal(jsonParsed.items.length, 1);
  assert.ok(!Number.isNaN(Date.parse(jsonParsed.items[0].createdAt)));
});
