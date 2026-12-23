import test from 'node:test';
import assert from 'node:assert/strict';
import type { Bookmark } from '../types/bookmark';
import {
  cosineSimilarity,
  parseNaturalQueryLocal,
  rankBookmarksWithIntent,
} from './searchEngine';
import { buildStarterBookmarks } from '../data/starterBookmarks';
import { EXAMPLE_QUERIES } from '../components/SearchBar';

const sampleBookmarks: Bookmark[] = [
  {
    id: '1',
    url: 'https://docs.python.org/3/',
    normalizedUrl: 'https://docs.python.org/3',
    domain: 'docs.python.org',
    title: 'Python 3 Tutorial',
    description: 'Official tutorial for Python programming.',
    summary: 'Walkthrough of Python syntax, lists, modules, and standard library.',
    thumbnail: null,
    favicon: null,
    tags: ['Python', 'Programming'],
    contentType: 'article',
    keyTakeaways: ['Covers Python data structures.'],
    suggestedSearchPhrases: ['python guide'],
    notes: '',
    isRead: false,
    isFavorite: true,
    createdAt: '2026-11-15T10:00:00.000Z',
    updatedAt: '2026-11-15T10:00:00.000Z',
    lastViewedAt: null,
    analysisSource: 'starter',
    extractionStatus: 'ok',
  },
  {
    id: '2',
    url: 'https://pytorch.org/tutorials/',
    normalizedUrl: 'https://pytorch.org/tutorials',
    domain: 'pytorch.org',
    title: 'Machine Learning Basics with PyTorch',
    description: 'Introduction to tensors and neural networks.',
    summary: 'Hands-on guide to machine learning workflows and model training.',
    thumbnail: null,
    favicon: null,
    tags: ['Machine Learning', 'Artificial Intelligence'],
    contentType: 'article',
    keyTakeaways: ['Explains autograd.'],
    suggestedSearchPhrases: ['ml tutorial'],
    notes: 'Read before next sprint',
    isRead: false,
    isFavorite: false,
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-10T10:00:00.000Z',
    lastViewedAt: null,
    analysisSource: 'starter',
    extractionStatus: 'ok',
  },
  {
    id: '3',
    url: 'https://www.youtube.com/watch?v=abc',
    normalizedUrl: 'https://youtube.com/watch?v=abc',
    domain: 'youtube.com',
    title: 'Building Websites with React',
    description: 'Video walkthrough.',
    summary: 'Practical video on building responsive modern websites.',
    thumbnail: null,
    favicon: null,
    tags: ['Web Development', 'React'],
    contentType: 'video',
    keyTakeaways: [],
    suggestedSearchPhrases: ['videos about building websites'],
    notes: '',
    isRead: true,
    isFavorite: false,
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
    lastViewedAt: null,
    analysisSource: 'starter',
    extractionStatus: 'ok',
  },
];

test('parseNaturalQueryLocal extracts content type, topic, status, and last-month dates', () => {
  const refDate = new Date('2026-12-23T12:00:00Z');
  const intent = parseNaturalQueryLocal(
    'Show me the articles about Python I saved last month',
    ['Python', 'Machine Learning', 'Web Development'],
    refDate
  );
  assert.deepEqual(intent.contentTypes, ['article']);
  assert.deepEqual(intent.topics, ['Python']);
  assert.equal(intent.dateAfter, '2026-11-01');
  assert.equal(intent.dateBefore, '2026-11-30');
  assert.equal(intent.dateLabel, 'Last month');

  const results = rankBookmarksWithIntent(sampleBookmarks, intent);
  assert.equal(results.length, 1);
  assert.equal(results[0].bookmark.id, '1');
  assert.ok(results[0].matchReasons.some((r) => /python/i.test(r)));
});

test('natural language unread query filters out already-read bookmarks', () => {
  const intent = parseNaturalQueryLocal(
    "Find links I saved about machine learning but haven't read",
    ['Machine Learning', 'Python']
  );
  assert.equal(intent.readStatus, 'unread');
  const results = rankBookmarksWithIntent(sampleBookmarks, intent);
  assert.equal(results.length, 1);
  assert.equal(results[0].bookmark.id, '2');
  assert.ok(results[0].matchReasons.some((r) => /unread/i.test(r)));
});

test('video query returns video bookmarks and highlights content type', () => {
  const intent = parseNaturalQueryLocal('Show videos about building websites', ['Web Development']);
  assert.deepEqual(intent.contentTypes, ['video']);
  const results = rankBookmarksWithIntent(sampleBookmarks, intent);
  assert.equal(results.length, 1);
  assert.equal(results[0].bookmark.id, '3');
});

test('cosineSimilarity computes exact similarity for identical and orthogonal vectors', () => {
  assert.equal(cosineSimilarity([1, 0, 0], [1, 0, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([], [1, 0]), 0);
});

test('rankBookmarksWithIntent preserves single-keyword synonym and page-excerpt hits', () => {
  const excerptOnlyBookmark: Bookmark = {
    ...sampleBookmarks[0],
    id: '4',
    title: 'Backend Engineering Notes',
    description: 'General architecture overview.',
    summary: 'Covers scaling stateless services.',
    tags: ['Architecture'],
    keyTakeaways: [],
    suggestedSearchPhrases: [],
    mainTextExcerpt: 'Uses Redis streams and idempotent consumers for reliability.',
  };

  const intent = parseNaturalQueryLocal('redis', ['Architecture']);
  const results = rankBookmarksWithIntent([excerptOnlyBookmark], intent);
  assert.equal(results.length, 1);
  assert.equal(results[0].bookmark.id, '4');

  const synonymIntent = parseNaturalQueryLocal('ml', []);
  const synResults = rankBookmarksWithIntent([sampleBookmarks[1]], synonymIntent);
  assert.equal(synResults.length, 1);
});

test('every suggested example query returns results on a fresh starter library', () => {
  const starters = buildStarterBookmarks();
  const topics = Array.from(new Set(starters.flatMap((b) => b.tags)));
  for (const example of EXAMPLE_QUERIES) {
    const intent = parseNaturalQueryLocal(example, topics);
    const results = rankBookmarksWithIntent(starters, intent);
    assert.ok(results.length > 0, `Expected example query "${example}" to return at least 1 match`);
  }
});
