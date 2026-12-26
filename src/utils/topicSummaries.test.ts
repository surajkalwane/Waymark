import assert from 'node:assert/strict';
import test from 'node:test';
import type { Bookmark } from '../types/bookmark';
import { buildTopicSummaries } from './topicSummaries';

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
    createdAt: '2026-06-01T00:00:00.000Z',
    updatedAt: '2026-06-01T00:00:00.000Z',
    lastViewedAt: null,
    analysisSource: 'manual',
    extractionStatus: 'ok',
    ...options,
  };
}

test('buildTopicSummaries groups trimmed tags case-insensitively', () => {
  const bookmarks = [
    makeBookmark('first', {
      title: 'React Basics',
      tags: [' React ', 'TypeScript'],
      createdAt: '2026-06-01T00:00:00.000Z',
      isRead: false,
    }),
    makeBookmark('second', {
      title: 'React Hooks',
      tags: ['react'],
      createdAt: '2026-06-05T00:00:00.000Z',
      isRead: true,
    }),
    makeBookmark('third', {
      title: 'React Patterns',
      tags: ['REACT'],
      createdAt: '2026-06-10T00:00:00.000Z',
      isRead: false,
    }),
  ];

  const summaries = buildTopicSummaries(bookmarks);
  const react = summaries.find((topic) => topic.name === 'React');

  assert.deepEqual(react, {
    name: 'React',
    count: 3,
    unreadCount: 2,
    lastSavedAt: '2026-06-10T00:00:00.000Z',
    sampleTitles: ['React Basics', 'React Hooks'],
  });
});

test('buildTopicSummaries sorts by count, then most recent save date', () => {
  const bookmarks = [
    makeBookmark('base', {
      title: 'Shared reference',
      tags: ['Alpha', 'Beta'],
      createdAt: '2026-06-03T00:00:00.000Z',
    }),
    makeBookmark('alpha', {
      title: 'Alpha update',
      tags: ['Alpha'],
      createdAt: '2026-06-04T00:00:00.000Z',
    }),
    makeBookmark('beta', {
      title: 'Beta update',
      tags: ['Beta'],
      createdAt: '2026-06-05T00:00:00.000Z',
    }),
    makeBookmark('popular', {
      title: 'Popular topic',
      tags: ['Popular'],
      createdAt: '2026-06-06T00:00:00.000Z',
    }),
    makeBookmark('popular-two', {
      title: 'Popular follow-up',
      tags: ['Popular'],
      createdAt: '2026-06-07T00:00:00.000Z',
    }),
    makeBookmark('popular-three', {
      title: 'Popular latest',
      tags: ['Popular'],
      createdAt: '2026-06-08T00:00:00.000Z',
    }),
  ];

  const summaries = buildTopicSummaries(bookmarks);

  assert.deepEqual(
    summaries.map((topic) => topic.name),
    ['Popular', 'Beta', 'Alpha']
  );
});

test('buildTopicSummaries ignores empty tags and keeps at most two sample titles', () => {
  const bookmarks = [
    makeBookmark('one', {
      title: 'First title',
      tags: [' ', '', 'Productivity'],
    }),
    makeBookmark('two', {
      title: 'Second title',
      tags: ['productivity'],
    }),
    makeBookmark('three', {
      title: 'Third title',
      tags: ['PRODUCTIVITY'],
    }),
  ];

  const [topic] = buildTopicSummaries(bookmarks);

  assert.deepEqual(topic, {
    name: 'Productivity',
    count: 3,
    unreadCount: 3,
    lastSavedAt: '2026-06-01T00:00:00.000Z',
    sampleTitles: ['First title', 'Second title'],
  });
});

test('buildTopicSummaries returns an empty array when no valid tags exist', () => {
  assert.deepEqual(
    buildTopicSummaries([
      makeBookmark('empty', { tags: ['', '  ', '\t'] }),
      makeBookmark('none'),
    ]),
    []
  );
});
